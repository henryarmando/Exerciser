import type { Period } from '../periods/period';
import { sessionsIn, totalOf } from '../reports/totals';
import type { Session } from '../session/session';
import type { Goal } from './goal';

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

export const isEnough = ({ amount }: Goal, done: number) => done >= amount - HAIR;

/** `sessions` has only what was done of its Exercise. See `sessionsOf`. */
export function goalProgressIn(period: Period, goal: Goal, sessions: Session[]): GoalProgress {
  const done = totalOf(sessionsIn(sessions, period), goal.type);
  return { goal, period, done, isReached: isEnough(goal, done) };
}
