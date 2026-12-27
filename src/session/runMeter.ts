import type { Phone } from '../phone/Phone';
import { DistanceMeter } from './distance';
import type { steadyClock } from './steadyClock';

/** In milliseconds. Finding the first position takes a few seconds even under open sky. */
const PATIENCE = 10_000;

export type Signal =
  /** Location access was refused, so nothing is measured. */
  | 'none'
  /** Nothing has been measured yet since it began. */
  | 'searching'
  | 'poor'
  | 'good';

/** What GPS measured of the Set going on. */
export interface Measured {
  covered: number;
  hadPoorSignal: boolean;
}

/**
 * Measures one run, for as long as it isn't paused. Positions are only used to work out how far it
 * is from one to the next, and are never kept.
 */
export function startRunMeter(
  { location }: Pick<Phone, 'location'>,
  clock: ReturnType<typeof steadyClock>,
  before: Measured,
  onReading: () => void,
) {
  const meter = new DistanceMeter(before.covered);
  const startedAt = clock.now().getTime();
  let { hadPoorSignal } = before;
  let hadSignal = false;
  let stopWatching: () => void;
  try {
    stopWatching = location.watch((reading) => {
      noteSignal(); // Before this reading ends a gap
      meter.add({ ...reading, time: clock.fromPhone(reading.time) });
      hadSignal ||= meter.hasSignal(clock.now());
      onReading();
    });
  } catch {
    return null; // Access was taken away in the meantime
  }

  function noteSignal() {
    const now = clock.now();
    hadPoorSignal ||= !meter.hasSignal(now) && now.getTime() - startedAt > PATIENCE;
  }

  return {
    measured(): Measured {
      noteSignal();
      return { covered: meter.metres, hadPoorSignal };
    },
    signal(): Signal {
      if (meter.hasSignal(clock.now())) return 'good';
      return hadSignal ? 'poor' : 'searching';
    },
    /** Stops for a pause or for good. Moving about after this isn't measured. */
    stop(): Measured {
      stopWatching();
      noteSignal();
      meter.breakOff();
      return { covered: meter.metres, hadPoorSignal };
    },
  };
}

export type RunMeter = NonNullable<ReturnType<typeof startRunMeter>>;
