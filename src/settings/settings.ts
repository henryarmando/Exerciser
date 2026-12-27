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

/** What amounts are shown and typed in. What is stored never depends on it. */
export interface Units {
  distance: 'miles' | 'kilometres';
  weight: 'pounds' | 'kilograms';
}

/** The first day of the week, numbered as in `Date.getDay()`: Sunday is 0. */
export type WeekStart = 0 | 1 | 6;
