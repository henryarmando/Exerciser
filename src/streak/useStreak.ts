import { useSavedData } from '../data/SavedDataContext';
import type { SavedData } from '../data/savedData';
import type { Day } from '../plan/day';
import { hasFinishedExercise } from '../session/session';
import { streakOn, type StreakHistory } from './streak';

export function useStreak(today: Day): number {
  const { data } = useSavedData();
  return streakOn(today, streakHistoryOf(data));
}

export const streakHistoryOf = (data: SavedData): StreakHistory => ({
  isWorkoutDay: (day) => isWorkoutDay(data, day),
  rules: data.settings.streakRules,
});

/** A Session still going on counts from its first finished Exercise, which matters if it runs past midnight. */
function isWorkoutDay({ sessions, sessionInProgress }: SavedData, day: Day) {
  const done = sessions[day];
  if (done && hasFinishedExercise(done)) return true;
  return sessionInProgress?.day === day && hasFinishedExercise(sessionInProgress);
}
