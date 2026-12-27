import type { Exercise } from '../exercises/exercise';
import { starterExercises } from '../exercises/starterExercises';
import type { GoalChange } from '../goals/goal';
import type { Day } from '../plan/day';
import type { WorkoutPlan } from '../plan/plan';
import type { Session, StoredSession } from '../session/session';
import type { Settings } from '../settings/settings';

/**
 * Everything the app keeps, stored as one piece of text.
 *
 * When this shape changes, raise VERSION and add a step to `upgrades`, so that
 * installing an update never loses anything. Also change `checkData.ts`, or backups can't be restored.
 */
export interface SavedData {
  version: typeof VERSION;
  welcomeDismissed: boolean;
  exercises: Exercise[];
  nextExerciseId: number;
  /** No longer in the library, but past plans still refer to them. */
  deletedExercises: Exercise[];
  /**
   * The plan of each day's first Workout, then of its second, and so on. A Workout's place in this list
   * is its slot. What was actually done is stored apart from it. There is always at least one.
   */
  plans: WorkoutPlan[];
  nextItemId: number;
  settings: Settings;
  /** What was done, by the day it was started. At most one for each slot, in that order. A day without any isn't there. */
  sessions: Record<Day, Session[]>;
  /** As it was a few seconds ago at most, so that it can survive the app closing. */
  sessionInProgress: StoredSession | null;
  /** Every choice of Goal, from the oldest to the newest. */
  goals: GoalChange[];
}

const VERSION = 14;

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
  4: (old) => ({ ...old, version: 5, sessions: {}, sessionInProgress: null }),
  5: (old) => {
    const withItems = (session: any) => ({
      ...session,
      items: session.items.map((item: any) => ({ ...item, skipped: false })),
    });
    return {
      ...old,
      version: 6,
      sessions: Object.fromEntries(
        Object.entries(old.sessions).map(([day, session]) => [day, { ...withItems(session), endedEarly: null }]),
      ),
      sessionInProgress: old.sessionInProgress && withItems(old.sessionInProgress),
    };
  },
  6: (old) => ({
    ...old,
    version: 7,
    settings: { ...old.settings, streakRules: [{ from: null, rule: 'every-other-day' }] },
  }),
  7: (old) => {
    const session = old.sessionInProgress;
    // When it was saved wasn't noted, so count only what is certain
    const savedAt = session && (session.pausedAt ?? session.partStartedAt);
    return { ...old, version: 8, sessionInProgress: session && { ...session, savedAt } };
  },
  8: (old) => ({
    ...old,
    version: 9,
    sessions: Object.fromEntries(
      Object.entries(old.sessions).map(([day, session]: [string, any]) => [day, { ...session, handLogged: false }]),
    ),
  }),
  9: (old) => {
    const isCardio = (id: number) =>
      [...old.exercises, ...old.deletedExercises].find((exercise) => exercise.id === id)?.category === 'Cardio';
    // What is planned gets what a new item would. What was already begun or done stays as it was.
    const withGps = (items: any[], hasGps: (item: any) => boolean) =>
      items.map((item) => (item.kind === 'exercise' ? { ...item, gps: hasGps(item) } : item));
    const without = (session: any) => ({ ...session, items: withGps(session.items, () => false) });
    const mapped = (all: object, change: (each: any) => object) =>
      Object.fromEntries(Object.entries(all).map(([day, each]) => [day, change(each)]));
    return {
      ...old,
      version: 10,
      workouts: mapped(old.workouts, (workout) => ({
        ...workout,
        items: withGps(workout.items, (item) => item.target.type !== 'reps' && isCardio(item.exerciseId)),
      })),
      sessions: mapped(old.sessions, without),
      sessionInProgress: old.sessionInProgress && {
        ...without(old.sessionInProgress),
        covered: 0,
        hadPoorSignal: false,
      },
    };
  },
  10: (old) => ({ ...old, version: 11, repeatingItems: [], usualTimes: [] }),
  11: (old) => ({ ...old, version: 12, goals: [] }),
  12: (old) => ({
    ...old,
    version: 13,
    settings: { ...old.settings, reminders: { workout: true, evening: true, eveningTime: '19:00' } },
  }),
  13: ({ workouts, repeatingItems, usualTimes, ...old }) => ({
    ...old,
    version: 14,
    plans: [{ workouts, repeatingItems, usualTimes }],
    sessions: Object.fromEntries(
      Object.entries(old.sessions).map(([day, session]: [string, any]) => [day, [{ ...session, slot: 0 }]]),
    ),
    sessionInProgress: old.sessionInProgress && { ...old.sessionInProgress, slot: 0 },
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
    return upgraded(text === null ? NEW : JSON.parse(text));
  } catch {
    return { state: 'damaged' }; // Not JSON
  }
}

/** Brings data of any earlier version up to this one. It only looks at the version, not at what is in it. */
export function upgraded(old: any): Loaded {
  try {
    let data = old;
    if (data?.version > VERSION) return { state: 'too-new' };
    while (Number.isInteger(data?.version) && upgrades[data.version]) data = upgrades[data.version](data);
    if (data?.version === VERSION) return { state: 'ready', data: data as SavedData };
  } catch {
    // Not what that version saved
  }
  return { state: 'damaged' };
}
