import { useMemo } from 'react';

import { useSavedData } from '../data/SavedDataContext';
import type { Day } from '../plan/day';
import { streakHistoryOf, streakOn } from './streak';

export function useStreak(today: Day): number {
  const { data } = useSavedData();
  const { sessions, sessionInProgress, settings } = data;
  // It goes back over the whole Streak, which can be years
  return useMemo(() => streakOn(today, streakHistoryOf({ sessions, sessionInProgress, settings })), [
    today, sessions, sessionInProgress, settings,
  ]);
}
