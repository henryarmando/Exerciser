import { TRACKING_TYPES, type TrackingType } from '../exercises/exercise';
import { periodAfter, periodOf, type Period } from '../periods/period';
import type { Day } from '../plan/day';
import type { WeekStart } from '../settings/settings';

/** How often a Goal starts again. */
export const GOAL_PERIODS = ['week', 'month', 'year'] as const;
export type GoalPeriod = (typeof GOAL_PERIODS)[number];

/** What makes two Goals the same one. So an Exercise has at most one for each kind of period and Tracking Type. */
export interface GoalKey {
  exerciseId: number;
  every: GoalPeriod;
  type: TrackingType;
}

/**
 * A Goal being set, changed or deleted. Whether a period was met is never stored, so correcting
 * history corrects it. A period goes by the latest choice made before it was over, so that a new
 * one counts for all of the period it is made in, and for none of those before.
 */
export interface GoalChange extends GoalKey {
  from: Day;
  /** In seconds, metres or reps. Null once it is deleted. */
  amount: number | null;
  /** A day in the latest period in which reaching it was celebrated, so that this happens once. */
  celebratedOn: Day | null;
}

export type Goal = GoalChange & { amount: number };

export const isSameGoal = (one: GoalKey, other: GoalKey) =>
  one.exerciseId === other.exerciseId && one.every === other.every && one.type === other.type;

/** Sets, changes or, with null, deletes a Goal. It replaces a choice made earlier that day, or later by a clock that was ahead. */
export function withGoal(goals: GoalChange[], key: GoalKey, day: Day, amount: number | null): GoalChange[] {
  const amountIn = (changes: GoalChange[]) => changes.findLast((goal) => isSameGoal(goal, key))?.amount ?? null;
  if (amountIn(goals) === amount) return goals;
  const kept = goals.filter((goal) => !isSameGoal(goal, key) || goal.from < day);
  if (amountIn(kept) === amount) return kept;
  const { exerciseId, every, type } = key;
  return [...kept, { exerciseId, every, type, from: day, amount, celebratedOn: null }];
}

/** Ends all Goals of an Exercise. The periods before this one keep theirs. */
export const withoutGoalsOf = (goals: GoalChange[], exerciseId: number, day: Day): GoalChange[] =>
  goals.filter((goal) => goal.exerciseId === exerciseId).reduce((left, goal) => withGoal(left, goal, day, null), goals);

/** The Goals of a week, month or year. */
export function goalsOf(goals: GoalChange[], period: Period): Goal[] {
  const latest = goals.filter(
    (goal, index) =>
      goal.every === period.kind &&
      goal.from <= period.last &&
      !goals.some((other, later) => later > index && other.from <= period.last && isSameGoal(other, goal)),
  );
  return latest.filter((goal): goal is Goal => goal.amount !== null);
}

/** Every Goal an Exercise has ever had, each once: weekly ones first, then monthly and yearly. */
export function goalKeysOf(goals: GoalChange[], exerciseId: number): GoalKey[] {
  return GOAL_PERIODS.flatMap((every) => TRACKING_TYPES.map((type) => ({ exerciseId, every, type }))).filter((key) =>
    goals.some((goal) => isSameGoal(goal, key)),
  );
}

/** The periods that are over in which there was this Goal, the latest first. */
export function pastPeriodsOf(goals: GoalChange[], key: GoalKey, today: Day, weekStart: WeekStart) {
  const changes = goals.filter((goal) => isSameGoal(goal, key));
  const past: { goal: Goal; period: Period }[] = [];
  let period = periodOf(key.every, changes[0].from, weekStart);
  for (; period.last < today; period = periodAfter(period, 1)) {
    for (const goal of goalsOf(changes, period)) past.unshift({ goal, period });
  }
  return past;
}
