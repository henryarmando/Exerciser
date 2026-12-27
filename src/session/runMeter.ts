import type { Phone } from '../phone/Phone';
import { DistanceMeter } from './distance';
import type { steadyClock } from './steadyClock';

/** In milliseconds, how long into a run it goes without saying that there is no signal. */
const PATIENCE = 10_000;
/** The same if it isn't known where the run began, because then the metres until there is a signal are lost. */
const PATIENCE_AT_START = 3_000;

export type Signal =
  /** Location access was refused, so nothing is measured. */
  | 'none'
  /** There is no position to measure from yet, so distance isn't counted. */
  | 'searching'
  | 'poor'
  | 'good';

/** What GPS measured of the Set going on. */
export interface Measured {
  covered: number;
  hadPoorSignal: boolean;
}

/**
 * Reads location, at first only to find out where the user is, and measures a run once told to.
 * Positions are only used to work out how far it is from one to the next, and are never kept.
 */
export function startRunMeter(
  { location }: Pick<Phone, 'location'>,
  clock: ReturnType<typeof steadyClock>,
  /** Called for each reading during a run. */
  onReading: () => void,
) {
  const meter = new DistanceMeter();
  /** Null while there is no run to measure. */
  let run: { startedAt: number; hadPoorSignal: boolean; movedAt: number } | null = null;
  let stopWatching: () => void;
  try {
    stopWatching = location.watch((reading) => {
      noteSignal(); // Before this reading ends a gap
      const time = clock.fromPhone(reading.time);
      const before = meter.metres;
      meter.add({ ...reading, time });
      if (!run) return;
      if (meter.metres > before) run.movedAt = time.getTime();
      onReading();
    });
  } catch {
    return null; // Access was taken away in the meantime
  }

  function noteSignal() {
    if (!run) return;
    const now = clock.now();
    const patience = meter.knowsStart() ? PATIENCE : PATIENCE_AT_START;
    run.hadPoorSignal ||= !meter.hasSignal(now) && now.getTime() - run.startedAt > patience;
  }

  return {
    /** Measures from this moment on, adding to what was measured before. */
    startRun(startedAt: number, { covered, hadPoorSignal }: Measured) {
      run = { startedAt, hadPoorSignal, movedAt: startedAt };
      meter.startAt(startedAt, covered);
    },
    /** Goes back to only finding out where the user is, for the run that comes next. */
    endRun() {
      run = null;
      meter.startAt(Infinity, 0);
    },
    /** Null while there is no run to measure. */
    measured(): Measured | null {
      noteSignal();
      return run && { covered: meter.metres, hadPoorSignal: run.hadPoorSignal };
    },
    /** When distance was last covered in this run, or it started. Null while there is no run to measure. */
    movedAt: () => run && run.movedAt,
    signal(): Signal {
      if (meter.hasSignal(clock.now())) return 'good';
      return meter.knowsStart() ? 'poor' : 'searching';
    },
    /** For a pause or for good. Moving about after this isn't measured. */
    stop: () => stopWatching(),
  };
}

export type RunMeter = NonNullable<ReturnType<typeof startRunMeter>>;
