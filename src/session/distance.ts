import type { LocationReading } from '../phone/Phone';

/** Readings the phone itself says may be further out than this are thrown away. */
const WORST_ACCURACY = 25;
/** Faster than anyone runs, so the reading must be wrong. In metres a second. */
const FASTEST = 12;
/** Slower than anyone walks, so any movement is GPS drift. In metres a second. */
const STILL = 0.5;
/** Setting off takes a clearer sign than staying in motion, so drift doesn't flicker between the two. */
const SETTING_OFF = 0.7;
/**
 * Some phones report no speed while their user is walking. Getting this many metres away
 * within this many seconds, and well beyond the accuracy, counts as moving all the same.
 */
const CLEARLY_MOVED = 6;
const CLEARLY_MOVED_WITHIN = 10;
/** Seconds over which speed is averaged, so one odd reading doesn't look like walking. */
const SPEED_MEMORY = 3;
/** Distance is settled in straight steps of at least this many metres, so small wobbles don't add up. */
const STEP = 10;
/** On stopping, a last part of a step is a wobble if it is shorter than this, or than half the accuracy. */
const SHORTEST_LAST_STEP = 3;
/** Without a reported speed, only a longer step can be told apart from drift. */
const STEP_WITHOUT_SPEED = 25;
/** How quickly the smoothed position lets go of older readings. In metres a second. */
const AGILITY = 4;
/** Seconds without a usable reading before the signal counts as lost. */
const SIGNAL_LOST = 10;
/** This many "impossible" readings in a row that agree mean the earlier position was the wrong one. */
const AGREEING = 3;

interface Position {
  latitude: number;
  longitude: number;
  /** How far out it may be, in metres. */
  accuracy: number;
  /** In metres a second, or null if the phone doesn't say. */
  speed: number | null;
  time: number;
}

/**
 * Adds up distance from GPS readings. It drops inaccurate and impossible ones, smooths
 * the rest, and ignores the drift of a phone that is standing still. A gap in the signal
 * is bridged with a straight line.
 */
export class DistanceMeter {
  /** In metres. It follows every reading, and never goes down. */
  metres = 0;
  used = 0;
  dropped = 0;
  /** How often it gave up on its earlier position, which leaves out the way between the two. */
  restarts = 0;
  /** The longest time between two usable readings, in seconds. */
  longestGap = 0;

  private smoothed: Position | null = null;
  /** The distance up to `counted`. Beyond that it is still a straight line that may change. */
  private settled = 0;
  private settledAt = -Infinity;
  private counted: Position | null = null;
  private isMoving = false;
  /** Smoothed positions of the last few seconds, oldest first. */
  private recent: Position[] = [];
  private rejected: Position[] = [];

  add(reading: LocationReading) {
    const { accuracy, speed } = reading;
    const time = reading.time.getTime();
    if (accuracy === null || accuracy > WORST_ACCURACY || (speed ?? 0) > FASTEST) return this.drop();
    // A phone never has perfect accuracy, and dividing by it must stay safe.
    const position: Position = { ...reading, accuracy: Math.max(accuracy, 1), time };

    if (!this.smoothed || !this.counted) return this.restartFrom(position);
    const seconds = (time - this.smoothed.time) / 1000;
    if (seconds <= 0) return this.drop();

    const jump = metresBetween(this.smoothed, position) - this.smoothed.accuracy - position.accuracy;
    if (jump > FASTEST * seconds) return this.reject(position);
    this.rejected = [];
    this.used++;
    this.longestGap = Math.max(this.longestGap, seconds);
    this.smoothed = smooth(this.smoothed, position, seconds);

    const signalWasLost = seconds > SIGNAL_LOST;
    this.recent = [...this.recent.filter((past) => time - past.time <= CLEARLY_MOVED_WITHIN * 1000), this.smoothed];

    const seemsStill = this.smoothed.speed !== null && this.smoothed.speed < (this.isMoving ? STILL : SETTING_OFF);
    const clearlyMoved =
      metresBetween(this.recent[0], this.smoothed) >= Math.max(CLEARLY_MOVED, 2 * position.accuracy);
    const isStill = seemsStill && !clearlyMoved;
    // Include the steps it took to notice, but nothing that is settled already
    if (seemsStill && clearlyMoved && !this.isMoving) {
      this.counted = this.recent.find((past) => past.time >= this.settledAt) ?? this.smoothed;
    }

    const step = metresBetween(this.counted, this.smoothed);
    if (isStill && !signalWasLost) {
      // Settle what was walked before stopping, then follow the drift without counting it.
      const wasMoving = this.isMoving;
      this.isMoving = false;
      if (wasMoving && step >= Math.max(SHORTEST_LAST_STEP, accuracy / 2)) this.settle(step);
      else this.counted = this.smoothed;
      return;
    }

    const needed = signalWasLost
      ? STEP + this.counted.accuracy + position.accuracy
      : Math.max(speed === null ? STEP_WITHOUT_SPEED : STEP, accuracy);
    if (step >= needed) this.settle(step);
    // Without a speed or a steady signal, a part of a step can't be told apart from drift.
    else if (speed !== null && !signalWasLost) this.metres = Math.max(this.metres, this.settled + step);
    this.isMoving = !isStill;
  }

  private settle(step: number) {
    this.settled += step;
    this.metres = Math.max(this.metres, this.settled);
    this.counted = this.smoothed;
    this.settledAt = this.smoothed?.time ?? this.settledAt;
  }

  /** Whether distance is being measured properly right now. */
  hasSignal(now: Date) {
    return this.smoothed !== null && now.getTime() - this.smoothed.time <= SIGNAL_LOST * 1000;
  }

  private drop() {
    this.dropped++;
  }

  private reject(position: Position) {
    this.dropped++;
    const previous = this.rejected.at(-1);
    const agrees =
      previous !== undefined &&
      metresBetween(previous, position) - previous.accuracy - position.accuracy <=
        (FASTEST * (position.time - previous.time)) / 1000;
    this.rejected = agrees ? [...this.rejected, position] : [position];
    if (this.rejected.length >= AGREEING) {
      this.restarts++;
      this.restartFrom(position);
    }
  }

  private restartFrom(position: Position) {
    this.used++;
    this.rejected = [];
    this.smoothed = position;
    this.counted = position;
    this.recent = [position];
    this.isMoving = false;
  }
}

/** A Kalman filter: accurate readings move the position more, and so does time passing. */
function smooth(from: Position, to: Position, seconds: number): Position {
  const doubt = from.accuracy ** 2 + seconds * AGILITY ** 2;
  const trust = doubt / (doubt + to.accuracy ** 2);
  return {
    latitude: from.latitude + trust * (to.latitude - from.latitude),
    longitude: from.longitude + trust * (to.longitude - from.longitude),
    accuracy: Math.sqrt((1 - trust) * doubt),
    speed:
      from.speed === null || to.speed === null
        ? to.speed
        : to.speed + (from.speed - to.speed) * Math.exp(-seconds / SPEED_MEMORY),
    time: to.time,
  };
}

const EARTH_RADIUS = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight-line distance, which is exact enough over the few metres between readings. */
function metresBetween(a: Position, b: Position) {
  const north = radians(b.latitude - a.latitude);
  const east = radians(b.longitude - a.longitude) * Math.cos(radians((a.latitude + b.latitude) / 2));
  return EARTH_RADIUS * Math.hypot(north, east);
}
