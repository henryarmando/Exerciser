import type { TimeOfDay } from '../plan/timeOfDay';
import type { StreakRuleChange } from '../streak/streak';

export interface Settings {
  units: Units;
  weekStart: WeekStart;
  /** The length of a new Rest, between Exercises and between Sets, in seconds. */
  defaultRest: number;
  /** Whether adding an Exercise also adds a Rest before it. */
  automaticRests: boolean;
  /** Every choice of Streak Rule, because each day is judged by the one in force on it. */
  streakRules: StreakRuleChange[];
  reminders: ReminderSettings;
}

export interface ReminderSettings {
  /** At the set time of a Workout. */
  workout: boolean;
  /** In the evening of a day that would break the Streak. */
  evening: boolean;
  eveningTime: TimeOfDay;
}

export const DISTANCE_UNITS = ['miles', 'kilometres'] as const;
export const WEIGHT_UNITS = ['pounds', 'kilograms'] as const;

/** What amounts are shown and typed in. What is stored never depends on it. */
export interface Units {
  distance: (typeof DISTANCE_UNITS)[number];
  weight: (typeof WEIGHT_UNITS)[number];
}

/** The first day of the week, numbered as in `Date.getDay()`: Sunday is 0. */
export const WEEK_STARTS = [0, 1, 6] as const;
export type WeekStart = (typeof WEEK_STARTS)[number];
