import type { Exercise } from '../exercises/exercise';
import { starterExercises } from '../exercises/starterExercises';
import type { Day } from '../plan/day';
import type { Workout } from '../plan/workout';
import type { Settings } from '../settings/settings';

/**
 * Everything the app keeps, stored as one piece of text.
 *
 * When this shape changes, raise VERSION and add a step to `upgrades`, so that
 * installing an update never loses anything.
 */
export interface SavedData {
  version: typeof VERSION;
  welcomeDismissed: boolean;
  exercises: Exercise[];
  nextExerciseId: number;
  /** No longer in the library, but past plans still refer to them. */
  deletedExercises: Exercise[];
  /** The plan. What was actually done is stored apart from it. */
  workouts: Record<Day, Workout>;
  nextItemId: number;
  settings: Settings;
}

const VERSION = 4;

/** Each step turns data of that version into the next one. */
const upgrades: Record<number, (old: any) => object> = {
  1: (old) => ({
    ...old,
    version: 2,
    exercises: starterExercises,
    nextExerciseId: starterExercises.length + 1,
  }),
  2: (old) => ({ ...old, version: 3, deletedExercises: [], workouts: {}, nextItemId: 1 }),
  3: (old) => ({
    ...old,
    version: 4,
    settings: {
      units: { distance: 'miles', weight: 'pounds' },
      weekStart: 1,
      defaultRest: 60,
      automaticRests: true,
    },
  }),
};

/** What the first version of the app started with. The upgrades add the rest. */
const NEW = { version: 1, welcomeDismissed: false };

export type Loaded =
  | { state: 'ready'; data: SavedData }
  | { state: 'too-new' } // Saved by a later version of the app
  | { state: 'damaged' };

export function parse(text: string | null): Loaded {
  try {
    let data = text === null ? NEW : JSON.parse(text);
    if (data?.version > VERSION) return { state: 'too-new' };
    while (upgrades[data?.version]) data = upgrades[data.version](data);
    if (data?.version === VERSION) return { state: 'ready', data: data as SavedData };
  } catch {
    // Not JSON, so it's damaged
  }
  return { state: 'damaged' };
}
