import { useMemo } from 'react';

import { useSavedData } from '../data/SavedDataContext';
import type { SavedData } from '../data/savedData';
import type { Day } from '../plan/day';
import { hasFinishedExercise } from '../session/session';
import { streakOn, type StreakHistory } from './streak';

export function useStreak(today: Day): number {
  const { data } = useSavedData();
  const { sessions, sessionInProgress, settings } = data;
  // It goes back over the whole Streak, which can be years
  return useMemo(() => streakOn(today, streakHistoryOf({ sessions, sessionInProgress, settings })), [
    today, sessions, sessionInProgress, settings,
  ]);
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
