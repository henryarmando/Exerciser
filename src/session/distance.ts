import type { LocationReading } from '../phone/Phone';

/** Readings the phone itself says may be further out than this are thrown away. */
const WORST_ACCURACY = 25;
/** Faster than anyone runs, so the reading must be wrong. In metres a second. */
const FASTEST = 12;
/** Slower than anyone walks, so any movement is GPS drift. In metres a second. */
const STILL = 0.5;
/** Setting off takes a clearer sign than staying in motion, so drift doesn't flicker between the two. */
const SETTING_OFF = 0.7;
/** Seconds over which speed is averaged, so one odd reading doesn't look like walking. */
const SPEED_MEMORY = 3;
/**
 * Some phones report no speed, or far too little, while their user is walking. The way covered is
 * never shorter than a straight line, so once this many metres of a line are missing by speed, and
 * well beyond the accuracy, speed is wrong.
 */
const CLEARLY_MISSING = 14;
/** The least share of the line that must be missing, because errors grow along with it. */
const MISSING_SHARE = 0.2;
/** In seconds. */
const LOOK_BACK = 60;
/** For a stretch without speed of at most this many seconds, less is needed to tell that the user went on. */
const SHORT_STRETCH = 20;
/** This many metres, and at the pace of a walk. */
const WENT_ON = 4;
/** Distance is settled in steps of at least this many metres, so small wobbles don't add up. */
const STEP = 10;
/** On stopping, a last part of a step is a wobble if it is shorter than this, or than half the accuracy. */
const SHORTEST_LAST_STEP = 3;
/** How far the phone may have gone since the last reading, if speed doesn't say more. In metres a second. */
const AGILITY = 2;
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

/** A smoothed position on the way. */
interface Place extends Position {
  /** The metres covered up to there going by speed alone, even where that was wrong. */
  bySpeed: number;
  /** The metres counted up to there. */
  counted: number;
}

/**
 * Adds up distance from GPS readings. It drops inaccurate and impossible ones, and ignores the
 * drift of a phone that is standing still.
 *
 * Positions swing from side to side by a few metres, so a line through them is longer than the
 * way really covered. The speed that GPS measures hardly has that error, so distance follows speed.
 * Positions tell whether that speed can be right, and take over where it isn't. A gap in the
 * signal is bridged with a straight line.
 */
export class DistanceMeter {
  /** In metres. Between two calls of `startAt` it follows every reading, and never goes down. */
  metres = 0;

  /** Nothing counts up to this moment. What comes before it only says where the user is then. */
  private startsAt = Infinity;
  private hasStarted = false;
  /** The distance up to `from`. What came after it may still change. */
  private settled = 0;
  private from: Place | null = null;
  private here: Place | null = null;
  private isMoving = false;
  private stoppedAt = -Infinity;
  /** Where the phone last said that it was moving. */
  private lastWithSpeed: Place | null = null;
  /** Whether speed is wrong at the moment, so that positions have to do. */
  private doubtsSpeed = false;
  /** Whether the signal was lost since `from`. */
  private isBridging = false;
  /** The last few seconds, oldest first. */
  private recent: Place[] = [];
  private rejected: Position[] = [];

  /**
   * Counts only what comes after this moment, on top of the metres covered before. The way since the
   * last known position is shared out by time, because the moment is hardly ever that of a reading.
   */
  startAt(moment: number, metres: number) {
    this.startsAt = moment;
    this.hasStarted = false;
    this.metres = metres;
  }

  add(reading: LocationReading) {
    const { accuracy, speed } = reading;
    const time = reading.time.getTime();
    if (accuracy === null || accuracy > WORST_ACCURACY || (speed ?? 0) > FASTEST) return;
    // A phone never has perfect accuracy, and dividing by it must stay safe.
    const position: Position = { ...reading, accuracy: Math.max(accuracy, 1), time };

    if (!this.hasStarted && time > this.startsAt) this.start(position);
    if (!this.here) return this.startFrom(position);
    const seconds = (time - this.here.time) / 1000;
    if (seconds <= 0) return;

    if (isImpossible(this.here, position)) return this.reject(position);
    this.rejected = [];

    if (seconds > SIGNAL_LOST) this.beginBridge();
    const { bySpeed } = this.here;
    // What was known before a gap says little about where the phone is after it
    const smoothed = this.isBridging && seconds > SIGNAL_LOST ? position : smooth(this.here, position, seconds);
    this.here = { ...smoothed, bySpeed, counted: 0 };
    if (speed !== null && speed >= STILL) {
      this.here.bySpeed += this.wayWithoutSpeed() || speed * seconds;
      this.lastWithSpeed = this.here;
    }
    if (this.isBridging) this.bridge(position.accuracy);
    else this.follow(position.accuracy);
    this.here.counted = this.settled + (this.isMoving ? this.step() : 0);
    if (this.hasStarted) this.metres = Math.max(this.metres, this.here.counted);
  }

  /** Stops here. Where the next reading is doesn't matter: the way there isn't counted. */
  breakOff() {
    if (this.isMoving) this.settle();
    this.here = null;
    this.rejected = [];
  }

  /** Whether it is known where the user was at the start, so that nothing from there on is missed. */
  knowsStart() {
    return this.here !== null && (this.hasStarted || this.startsAt - this.here.time <= SIGNAL_LOST * 1000);
  }

  /** Whether distance is being measured properly right now. */
  hasSignal(now: Date) {
    return this.here !== null && now.getTime() - this.here.time <= SIGNAL_LOST * 1000;
  }

  /** Begins to count, now that there is a first reading after the start. */
  private start(next: Position) {
    const before = this.knowsStart() ? this.here : null;
    this.hasStarted = true;
    this.settled = this.metres;
    this.here = null;
    if (!before) return;
    const share = Math.max(0, (this.startsAt - before.time) / (next.time - before.time));
    const place = share < 1 && !isImpossible(before, next) ? between(before, next, share) : before;
    this.goOnFrom({ ...place, time: this.startsAt, bySpeed: 0, counted: this.settled });
  }

  /** The way since the phone last reported speed, if it was silent for a moment while the user went on. */
  private wayWithoutSpeed() {
    const from = this.lastWithSpeed;
    const here = this.here!;
    if (!from || this.isBridging) return 0;
    const seconds = (here.time - from.time) / 1000;
    const way = metresBetween(from, here);
    const wentOn = way >= Math.max(WENT_ON, here.accuracy) && way >= SETTING_OFF * seconds;
    return wentOn && seconds > 2 && seconds <= SHORT_STRETCH ? way : 0;
  }

  private follow(accuracy: number) {
    const here = this.here!;
    this.recent = [...this.recent.filter((past) => here.time - past.time <= LOOK_BACK * 1000), here];
    const clearly = Math.max(CLEARLY_MISSING, 2 * accuracy);
    const isMissing = (metres: number) => (past: Place) => {
      const line = metresBetween(past, here);
      const isWalked = line >= (STILL * (here.time - past.time)) / 1000;
      return isWalked && line - (here.bySpeed - past.bySpeed) >= Math.max(metres, MISSING_SHARE * line);
    };

    if (this.doubtsSpeed) {
      if (!this.recent.some(isMissing(clearly / 2))) {
        this.settle();
        this.doubtsSpeed = false;
      }
    } else {
      const past = this.recent.find(isMissing(clearly));
      if (past) {
        // Include the steps it took to notice
        this.settled = Math.max(this.settled, past.counted + metresBetween(past, here));
        this.from = here;
        this.doubtsSpeed = true;
      }
    }

    const wasMoving = this.isMoving;
    const seemsStill = here.speed === null || here.speed < (wasMoving ? STILL : SETTING_OFF);
    this.isMoving = this.doubtsSpeed || !seemsStill;
    if (!this.isMoving) this.standStill(wasMoving);
    else if (!wasMoving) this.setOff();
    else if (this.step() >= Math.max(STEP, accuracy)) this.settle();
  }

  /** Settles what was walked before stopping, then follows the drift without counting it. */
  private standStill(wasMoving: boolean) {
    if (wasMoving) {
      if (this.step() >= Math.max(SHORTEST_LAST_STEP, this.here!.accuracy / 2)) this.settled += this.step();
      this.stoppedAt = this.here!.time;
    }
    this.from = this.here;
  }

  /** It takes a moment to notice, so this includes the first steps. */
  private setOff() {
    if (this.doubtsSpeed) return;
    const { time } = this.here!;
    const since = Math.max(this.stoppedAt, time - SPEED_MEMORY * 1000);
    // At or before that, because readings can be further apart
    this.from = this.recent.findLast((past) => past.time <= since) ?? this.recent[0];
  }

  /** The metres since `from`. */
  private step() {
    const from = this.from!;
    const here = this.here!;
    return this.doubtsSpeed ? metresBetween(from, here) : here.bySpeed - from.bySpeed;
  }

  private settle() {
    this.settled += this.step();
    this.from = this.here;
  }

  private beginBridge() {
    if (this.isMoving) this.settle();
    this.from = this.here;
    this.isMoving = false;
    this.doubtsSpeed = false;
    this.isBridging = true;
  }

  private bridge(accuracy: number) {
    const way = metresBetween(this.from!, this.here!);
    // Less than this can't be told apart from drift, so wait for a longer way
    if (way < STEP + this.from!.accuracy + accuracy) return;
    this.settled += way;
    this.goOnFrom(this.here!);
  }

  private reject(position: Position) {
    const previous = this.rejected.at(-1);
    const agrees = previous !== undefined && !isImpossible(previous, position);
    this.rejected = agrees ? [...this.rejected, position] : [position];
    if (this.rejected.length >= AGREEING) {
      this.breakOff();
      this.startFrom(position);
    }
  }

  private startFrom(position: Position) {
    this.rejected = [];
    this.goOnFrom({ ...position, bySpeed: 0, counted: this.settled });
  }

  private goOnFrom(place: Place) {
    this.here = place;
    this.from = place;
    this.recent = [place];
    this.lastWithSpeed = place;
    this.stoppedAt = place.time;
    this.isMoving = false;
    this.doubtsSpeed = false;
    this.isBridging = false;
  }
}

/** A Kalman filter: accurate readings move the position more, and so does time passing. */
function smooth(from: Position, to: Position, seconds: number): Position {
  const doubt = from.accuracy ** 2 + seconds * Math.max(AGILITY, 2 * (to.speed ?? 0)) ** 2;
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

/** This share of the way from one to the other. */
const between = (from: Position, to: Position, share: number): Position => ({
  ...from,
  latitude: from.latitude + share * (to.latitude - from.latitude),
  longitude: from.longitude + share * (to.longitude - from.longitude),
});

/** Whether nobody could have got there in the time between. */
const isImpossible = (from: Position, to: Position) =>
  metresBetween(from, to) - from.accuracy - to.accuracy > (FASTEST * (to.time - from.time)) / 1000;

const EARTH_RADIUS = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Straight-line distance, which is exact enough over the few metres between readings. */
function metresBetween(a: Position, b: Position) {
  const north = radians(b.latitude - a.latitude);
  const east = radians(b.longitude - a.longitude) * Math.cos(radians((a.latitude + b.latitude) / 2));
  return EARTH_RADIUS * Math.hypot(north, east);
}
