import { periodAfter, periodOf, type Period } from '../periods/period';
import type { Day } from '../plan/day';
import { sessionsIn, sessionsOf, totalOf } from '../reports/totals';
import type { Session } from '../session/session';
import type { WeekStart } from '../settings/settings';
import { GOAL_PERIODS, goalsOf, type Goal, type GoalChange, type GoalPeriod } from './goal';
import { goalProgressIn, isEnough, type GoalProgress } from './progress';

/** The weeks, months or years with any of these days in them, the earliest first. */
export function periodsDuring({ first, last }: Pick<Period, 'first' | 'last'>, kind: GoalPeriod, weekStart: WeekStart): Period[] {
  const periods: Period[] = [];
  for (let period = periodOf(kind, first, weekStart); period.first <= last; period = periodAfter(period, 1)) {
    periods.push(period);
  }
  return periods;
}

/**
 * On which of these days each Goal was reached. That is worked out from what was done, like everything
 * else about Goals, so correcting history corrects it. `sessions` go from the oldest to the newest.
 */
export function goalsReachedDuring(
  days: Pick<Period, 'first' | 'last'>,
  goals: GoalChange[],
  sessions: Session[],
  weekStart: WeekStart,
): Map<Day, GoalProgress[]> {
  const reached = new Map<Day, GoalProgress[]>();
  for (const period of GOAL_PERIODS.flatMap((kind) => periodsDuring(days, kind, weekStart))) {
    const during = sessionsIn(sessions, period);
    for (const goal of goalsOf(goals, period)) {
      const done = sessionsOf(during, goal.exerciseId);
      const day = dayReached(goal, done);
      if (day === undefined || day < days.first || day > days.last) continue;
      reached.set(day, [...(reached.get(day) ?? []), goalProgressIn(period, goal, done)]);
    }
  }
  return reached;
}

/** `done` has only what was done of its Exercise in one period. */
function dayReached(goal: Goal, done: Session[]): Day | undefined {
  let total = 0;
  return done.find((session) => isEnough(goal, (total += totalOf([session], goal.type))))?.day;
}
