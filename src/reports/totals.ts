import type { Category, TrackingType } from '../exercises/exercise';
import { isIn, type Period } from '../periods/period';
import { hasFinishedExercise, hasResults, type Session, type SessionExercise } from '../session/session';

/**
 * What Sessions add up to. Every Set really done counts, also those of an Exercise that wasn't
 * finished. Everything here goes through the Sessions once, so a year of them stays quick.
 */

export const sessionsIn = (sessions: Session[], period: Pick<Period, 'first' | 'last'>) =>
  sessions.filter(({ day }) => isIn(period, day));

/** What was done of one Exercise: only the Sessions with any of it, and in them only that. */
export const sessionsOf = (sessions: Session[], exerciseId: number): Session[] =>
  sessions
    .map((session) => ({
      ...session,
      items: session.items.filter((item) => item.kind === 'exercise' && item.exerciseId === exerciseId),
    }))
    .filter(hasResults);

/** Reps, seconds and metres, each on its own. One that was never measured isn't there. */
export type Totals = Partial<Record<TrackingType, number>>;

export interface ExerciseTotals {
  exerciseId: number;
  sets: number;
  totals: Totals;
}

/** For each Exercise of which anything was done, whatever it was called at the time. */
export function totalsByExercise(sessions: Session[]): ExerciseTotals[] {
  const all = new Map<number, ExerciseTotals>();
  for (const { exerciseId, result } of exercisesDone(sessions)) {
    const each = all.get(exerciseId) ?? { exerciseId, sets: 0, totals: {} };
    each.sets += result.sets.length;
    for (const set of result.sets) {
      for (const [type, amount] of Object.entries(set) as [TrackingType, number][]) {
        each.totals[type] = (each.totals[type] ?? 0) + amount;
      }
    }
    all.set(exerciseId, each);
  }
  return [...all.values()];
}

/** The total in one Tracking Type, over every Exercise in these Sessions. */
export const totalOf = (sessions: Session[], type: TrackingType) =>
  exercisesDone(sessions)
    .flatMap(({ result }) => result.sets)
    .reduce((total, set) => total + (set[type] ?? 0), 0);

/** The heaviest weight anything was done with, in kilograms, or 0 without any. */
export const heaviestIn = (sessions: Session[]) =>
  Math.max(0, ...exercisesDone(sessions).map(({ result }) => result.weight ?? 0));

/** The Sets done in each Category, most first. The Categories are those the Exercises had at the time. */
export function setsByCategory(sessions: Session[]): { category: Category; sets: number }[] {
  const all = new Map<Category, number>();
  for (const { category, result } of exercisesDone(sessions)) {
    all.set(category, (all.get(category) ?? 0) + result.sets.length);
  }
  return [...all].map(([category, sets]) => ({ category, sets })).sort((a, b) => b.sets - a.sets);
}

/** Those that make their day a Workout Day. */
export const workoutsDone = (sessions: Session[]) => sessions.filter(hasFinishedExercise).length;

/** In seconds, Rests included and pauses not. A Session in which nothing was done adds nothing. */
export const workoutTime = (sessions: Session[]) =>
  sessions.filter(hasResults).reduce((total, { duration }) => total + duration, 0);

const exercisesDone = (sessions: Session[]) =>
  sessions.flatMap(({ items }) =>
    items.filter((item): item is SessionExercise => item.kind === 'exercise' && item.result.sets.length > 0),
  );
