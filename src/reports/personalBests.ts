import type { Day } from '../plan/day';
import type { Session } from '../session/session';

export interface Best {
  amount: number;
  /** When it was first reached. */
  day: Day;
}

/** In reps, seconds, metres and kilograms. One that doesn't apply isn't there. */
export interface PersonalBests {
  reps?: Best;
  time?: Best;
  distance?: Best;
  /** Seconds for each unit of distance, over whole Sets of at least that long. */
  pace?: Best;
  weight?: Best;
}

/** A distance that rounds to the whole unit counts as one, since that is how it is shown. */
const NEARLY_ONE = 0.995;

/**
 * The best single Sets of all time. `sessions` has only the one Exercise, and starts with the oldest.
 * Only a Set's whole distance and time are kept, so the fastest mile within a longer run isn't known.
 */
export function personalBests(sessions: Session[], metresInUnit: number): PersonalBests {
  const bests: PersonalBests = {};
  const consider = (kind: keyof PersonalBests, day: Day, amount: number, isBetter: (best: number) => boolean) => {
    const best = bests[kind];
    if (!best || isBetter(best.amount)) bests[kind] = { amount, day };
  };

  for (const { day, items } of sessions) {
    for (const item of items) {
      if (item.kind === 'rest' || item.result.sets.length === 0) continue;
      const { sets, weight, mayBeOff } = item.result;
      if (weight) consider('weight', day, weight, (best) => weight > best);
      for (const { reps, time, distance } of sets) {
        if (reps) consider('reps', day, reps, (best) => reps > best);
        if (time) consider('time', day, time, (best) => time > best);
        if (mayBeOff) continue; // A bad signal shouldn't set a record. The user can still confirm the distance
        if (distance) consider('distance', day, distance, (best) => distance > best);
        if (time && distance && distance / metresInUnit >= NEARLY_ONE) {
          const pace = time / (distance / metresInUnit);
          consider('pace', day, pace, (best) => pace < best);
        }
      }
    }
  }
  return bests;
}
