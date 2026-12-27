import type { SavedDataStore } from '../data/SavedDataContext';
import type { SavedData } from '../data/savedData';
import { isIn, periodOf } from '../periods/period';
import type { Phone } from '../phone/Phone';
import { dayBefore, dayOf, type Day } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import { GOAL_PERIODS, goalsOf } from './goal';
import { goalProgressIn, type GoalProgress } from './progress';

export type ReachedGoals = ReturnType<typeof watchForReachedGoals>;

/**
 * Notices when a change to what was done reaches a Goal: a Session that ends, or one that is
 * corrected or added. Each is noted as celebrated at once, so it is never repeated, whatever is
 * corrected later or however often the app is opened.
 */
export function watchForReachedGoals(saved: SavedDataStore, clock: Phone['clock']) {
  let before = saved.current();
  let reached: GoalProgress[] = [];
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());

  const stop = saved.onChange(() => {
    const old = before;
    const data = (before = saved.current());
    if (data.sessions === old.sessions) return;
    const today = dayOf(clock.now());
    const newly = recentGoals(data, today).filter(
      ({ goal, period, isReached }) =>
        isReached &&
        !(goal.celebratedOn && isIn(period, goal.celebratedOn)) &&
        !goalProgressIn(period, goal, sessionsOf(Object.values(old.sessions).flat(), goal.exerciseId)).isReached,
    );
    if (newly.length === 0) return;
    reached = [...reached, ...newly];
    saved.save({
      goals: data.goals.map((goal) => {
        const celebrated = newly.find((each) => each.goal === goal);
        return celebrated ? { ...goal, celebratedOn: earlier(celebrated.period.last, today) } : goal;
      }),
    });
    tell();
  });

  return {
    /** Those the user hasn't seen celebrated yet. The same list until it changes. */
    current: () => reached,
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** The user has seen them. */
    clear() {
      if (reached.length === 0) return;
      reached = [];
      tell();
    },
    stop,
  };
}

/**
 * Of the periods that today or yesterday is in. Yesterday, because a Workout may run past midnight or
 * be written down the next morning. Older periods are only put right, without a celebration.
 */
function recentGoals({ goals, sessions, settings }: SavedData, today: Day): GoalProgress[] {
  return GOAL_PERIODS.flatMap((kind) => {
    const current = periodOf(kind, today, settings.weekStart);
    const yesterdays = periodOf(kind, dayBefore(today), settings.weekStart);
    return current.first === yesterdays.first ? [current] : [yesterdays, current];
  }).flatMap((period) =>
    goalsOf(goals, period).map((goal) => goalProgressIn(period, goal, sessionsOf(Object.values(sessions).flat(), goal.exerciseId))),
  );
}

const earlier = (one: Day, other: Day) => (one < other ? one : other);
