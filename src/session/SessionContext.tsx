import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useSavedDataStore } from '../data/SavedDataContext';
import { useExercises } from '../exercises/useExercises';
import { usePhone } from '../phone/PhoneContext';
import type { Day } from '../plan/day';
import { workoutOn } from '../plan/usePlan';
import type { SessionItem } from './session';
import { createSessionRunner, type SessionRunner } from './sessionRunner';

const SessionContext = createContext<SessionRunner | null>(null);

/** Keeps a Session going for as long as the app is open, whatever screen is on show. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const phone = usePhone();
  const saved = useSavedDataStore();
  const [runner] = useState(() => createSessionRunner(phone, saved));
  useEffect(() => runner.close, [runner]);
  return <SessionContext.Provider value={runner}>{children}</SessionContext.Provider>;
}

function useRunner() {
  const runner = useContext(SessionContext);
  if (!runner) throw new Error('A Session must be used inside SessionProvider');
  return runner;
}

/** The Session in progress, if there is one, and what the user can do with it. */
export function useSession() {
  const runner = useRunner();
  const saved = useSavedDataStore();
  const { find } = useExercises();

  return {
    session: useSyncExternalStore(runner.onChange, runner.current),
    completeSet: runner.completeSet,
    skip: runner.skip,
    addToRest: runner.addToRest,
    pause: runner.pause,
    resume: runner.resume,
    reorder: runner.reorder,
    endEarly: runner.endEarly,
    correct: runner.correct,
    unlessDoubleTap: runner.unlessDoubleTap,
    unlessJustMoved: runner.unlessJustMoved,
    /** Starts a day's Workout as it is planned now. Says whether it did. */
    start(day: Day) {
      const planned = workoutOn(saved.current(), day)?.items ?? [];
      return runner.start(
        day,
        planned.map((item): SessionItem => {
          if (item.kind === 'rest') return { ...item, skipped: false };
          const { name, category } = find(item.exerciseId);
          return { ...item, name, category, result: { sets: [], weight: item.target.weight }, skipped: false };
        }),
      );
    },
  };
}

/** The time by the Session's own clock, in milliseconds. Follows every second, and every beep. */
export function useSessionTime() {
  const { clock } = usePhone();
  const runner = useRunner();
  const [, redraw] = useState(0);
  useEffect(() => {
    const again = () => redraw((count) => count + 1);
    const stops = [clock.onTick(again), runner.onChange(again)];
    return () => stops.forEach((stop) => stop());
  }, [clock, runner]);
  return runner.now();
}
