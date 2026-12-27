import { useSavedData } from '../data/SavedDataContext';
import type { Day } from '../plan/day';
import type { SessionExercise } from './session';

/** Saves and deletes the Hand-Logged Session of a day. */
export function useHandLog(day: Day) {
  const { data, save } = useSavedData();
  const { sessions, nextItemId } = data;
  const existing = sessions[day];

  return {
    /** The one there is already, to be edited. */
    logged: existing?.handLogged ? existing : undefined,
    log(items: SessionExercise[], duration: number) {
      save({
        sessions: {
          ...sessions,
          [day]: { day, startedAt: null, duration, endedEarly: null, handLogged: true, items },
        },
        nextItemId: idAfter(items, nextItemId),
      });
    },
    remove() {
      const { [day]: _, ...others } = sessions;
      save({ sessions: others });
    },
    /** An id for another item, before any of these is saved. */
    newId: (items: SessionExercise[]) => idAfter(items, nextItemId),
  };
}

const idAfter = (items: SessionExercise[], next: number) => Math.max(next, ...items.map(({ id }) => id + 1));
