import type { SavedData } from '../data/savedData';
import { dayBefore, type Day } from '../plan/day';
import { hasFinishedExercise } from '../session/session';
import { plural } from '../text';

/** How often there must be a Workout Day. Every other day means never two days in a row without one. */
export const STREAK_RULES = ['every-day', 'every-other-day'] as const;
export type StreakRule = (typeof STREAK_RULES)[number];

/** A choice of Streak Rule, in force from this day until the next choice. */
export interface StreakRuleChange {
  /** Null for the one the app starts with, which covers every day before the first choice too. */
  from: Day | null;
  rule: StreakRule;
}

/** What a Streak is worked out from. It is never stored itself, so correcting history corrects it. */
export interface StreakHistory {
  isWorkoutDay(day: Day): boolean;
  /** From the oldest to the newest. */
  rules: StreakRuleChange[];
}

type From = Pick<SavedData, 'sessions' | 'sessionInProgress' | 'settings'>;

export const streakHistoryOf = (data: From): StreakHistory => ({
  isWorkoutDay: (day) => isWorkoutDay(data, day),
  rules: data.settings.streakRules,
});

/** A Session still going on counts from its first finished Exercise, which matters if it runs past midnight. */
function isWorkoutDay({ sessions, sessionInProgress }: From, day: Day) {
  const done = sessions[day];
  if (done && hasFinishedExercise(done)) return true;
  return sessionInProgress?.day === day && hasFinishedExercise(sessionInProgress);
}

export const ruleOn = (rules: StreakRuleChange[], day: Day): StreakRule =>
  rules.findLast(({ from }) => from === null || from <= day)!.rule;

/** A choice replaces any other made for the same day, or later by a clock that was ahead. */
export const withRuleFrom = (rules: StreakRuleChange[], day: Day, rule: StreakRule): StreakRuleChange[] => [
  ...rules.filter(({ from }) => from === null || from < day),
  { from: day, rule },
];

/** The number of Workout Days in the unbroken run up to today. Today adds to it, but can't break it yet. */
export function streakOn(today: Day, history: StreakHistory): number {
  let count = history.isWorkoutDay(today) ? 1 : 0;
  for (let day = dayBefore(today); keepsStreak(day, history); day = dayBefore(day)) {
    if (history.isWorkoutDay(day)) count++;
  }
  return count;
}

/** How long a Streak is: "1 workout day", "12 workout days" */
export const streakInWords = (streak: number) => plural(streak, 'workout day');

/** The Streak that will be lost at the end of this day unless it becomes a Workout Day, or 0 if none will. */
export const streakAtRiskOn = (day: Day, history: StreakHistory) =>
  keepsStreak(day, history) ? 0 : streakOn(day, history);

/**
 * Whether the Streak survives the end of this day: it is a Workout Day or a Rest Day. Each day
 * is judged by the rule in force on it, so a later change of rule never breaks what was earned.
 */
function keepsStreak(day: Day, { isWorkoutDay, rules }: StreakHistory) {
  return isWorkoutDay(day) || (ruleOn(rules, day) === 'every-other-day' && isWorkoutDay(dayBefore(day)));
}
