import { useSavedData } from '../data/SavedDataContext';
import type { Day } from '../plan/day';
import { putSession, sessionIn, withoutSession, type SessionExercise } from './session';

/** Saves and deletes the Hand-Logged Session of one of a day's Workouts. */
export function useHandLog(day: Day, slot: number) {
  const { data, save } = useSavedData();
  const { sessions, nextItemId } = data;
  const existing = sessionIn(sessions, day, slot);

  return {
    /** The one there is already, to be edited. */
    logged: existing?.handLogged ? existing : undefined,
    log(items: SessionExercise[], duration: number) {
      save({
        sessions: putSession(sessions, { day, slot, startedAt: null, duration, endedEarly: null, handLogged: true, items }),
        nextItemId: idAfter(items, nextItemId),
      });
    },
    remove() {
      save({ sessions: withoutSession(sessions, day, slot) });
    },
    /** An id for another item, before any of these is saved. */
    newId: (items: SessionExercise[]) => idAfter(items, nextItemId),
  };
}

const idAfter = (items: SessionExercise[], next: number) => Math.max(next, ...items.map(({ id }) => id + 1));
