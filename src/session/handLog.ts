import type { SavedData } from '../data/savedData';
import type { Exercise, TrackingType } from '../exercises/exercise';
import type { Day } from '../plan/day';
import { estimateSeconds } from '../plan/estimate';
import type { ExerciseItem, WorkoutItem } from '../plan/workout';
import type { Settings } from '../settings/settings';
import { hasResults, sessionIn, type SessionExercise } from './session';

/** What goes into a Hand-Logged Session. It has no Rests, because nobody timed them. */

/**
 * Whether one of a day's Workouts can be logged by hand. Each has at most one Session, and what was
 * done with the app is never replaced. One in which nothing at all was done isn't worth keeping.
 */
export function canLogByHand({ sessions, sessionInProgress }: SavedData, day: Day, slot: number, today: Day) {
  if (day > today || sessionInProgress?.day === day) return false;
  const session = sessionIn(sessions, day, slot);
  return !session || !hasResults(session);
}

/** A planned Exercise as if it went exactly to plan. */
export function asPlanned(item: ExerciseItem, { name, category }: Exercise): SessionExercise {
  const { type, amount, sets, weight } = item.target;
  return {
    ...item,
    name,
    category,
    result: { sets: Array.from({ length: sets }, () => ({ [type]: amount })), weight },
    skipped: false,
    gps: false, // Even if it was planned, it didn't measure this
  };
}

/** One that wasn't planned. Its Target is what was done, so it is always finished. */
export function notPlanned(
  item: Omit<SessionExercise, 'target' | 'kind' | 'skipped' | 'gps'>,
  type: TrackingType,
): SessionExercise {
  const { sets, weight } = item.result;
  const target = { type, amount: sets[0][type]!, sets: sets.length, weight };
  return { ...item, kind: 'exercise', target, skipped: false, gps: false };
}

/** About how long it took, in whole minutes but given in seconds. Null without Exercises. */
export function estimateDuration(
  items: SessionExercise[],
  planned: WorkoutItem[],
  { automaticRests, defaultRest }: Settings,
): number | null {
  if (items.length === 0) return null;
  const restAfter = ({ id }: SessionExercise) => {
    const index = planned.findIndex((item) => item.id === id);
    const next = planned[index + 1];
    if (index === -1 || !next) return automaticRests ? defaultRest : 0;
    return next.kind === 'rest' ? next.seconds : 0;
  };
  const rests = items.slice(0, -1).reduce((total, item) => total + restAfter(item), 0);
  const seconds = estimateSeconds(items.map(asDone)) + rests;
  return Math.max(1, Math.round(seconds / 60)) * 60;
}

/** With what was done as its Target, so that is what gets estimated. A run with a time needs no guess. */
function asDone(item: SessionExercise): SessionExercise {
  const { target, result } = item;
  const { sets } = result;
  const type = sets.every((set) => set.time) ? 'time' : target.type;
  const total = sets.reduce((sum, set) => sum + (set[type] ?? 0), 0);
  return { ...item, target: { ...target, type, sets: sets.length, amount: total / sets.length } };
}
