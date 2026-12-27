import { useMemo } from 'react';

import { useSavedData } from '../data/SavedDataContext';
import type { Day } from '../plan/day';
import { hasResults, type Session } from '../session/session';

/**
 * Every Session there is something to say about, from the oldest to the newest: anything was done, or
 * it Ended Early. One on a day still to come, by a clock that was set back, waits for that day.
 */
export function useHistory(today: Day): Session[] {
  const { sessions } = useSavedData().data;
  return useMemo(
    () =>
      Object.values(sessions)
        .flat()
        .filter((session) => session.day <= today && (hasResults(session) || session.endedEarly !== null))
        .sort((a, b) => (a.day === b.day ? a.slot - b.slot : a.day < b.day ? -1 : 1)),
    [sessions, today],
  );
}
