import type { TrackingType } from '../exercises/exercise';
import { isIn, type Period } from '../periods/period';
import type { Session } from '../session/session';
import type { Goal, GoalKey } from './goal';

/** A Goal in one week, month or year, and how far it got. */
export interface GoalProgress {
  goal: Goal;
  period: Period;
  /** In seconds, metres or reps. */
  done: number;
  isReached: boolean;
}

/** Amounts are added up from fractions, such as tenths of a mile, which may end up a hair below their sum. */
const HAIR = 0.001;

type Amounts = { day: string; amount: number }[];

/** What was done of an Exercise in one Tracking Type, Session by Session. */
export function amountsOf(sessions: Session[], { exerciseId, type }: Pick<GoalKey, 'exerciseId' | 'type'>): Amounts {
  return sessions.map(({ day, items }) => ({
    day,
    amount: items.reduce(
      (total, item) =>
        item.kind === 'exercise' && item.exerciseId === exerciseId ? total + sumOf(item.result.sets, type) : total,
      0,
    ),
  }));
}

const sumOf = (sets: Partial<Record<TrackingType, number>>[], type: TrackingType) =>
  sets.reduce((total, set) => total + (set[type] ?? 0), 0);

export function progressOf(goal: Goal, period: Period, amounts: Amounts): GoalProgress {
  const done = amounts.reduce((total, { day, amount }) => (isIn(period, day) ? total + amount : total), 0);
  return { goal, period, done, isReached: done >= goal.amount - HAIR };
}
