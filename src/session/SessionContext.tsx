import { createContext, useContext, useEffect, useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useSavedDataStore } from '../data/SavedDataContext';
import { useExercises } from '../exercises/useExercises';
import { useShowing, useWhileShowing } from '../look/Showing';
import { usePhone } from '../phone/PhoneContext';
import type { Day } from '../plan/day';
import { planIn, workoutOn } from '../plan/plan';
import type { SessionItem } from './session';
import { createSessionRunner, type SessionRunner } from './sessionRunner';

const SessionContext = createContext<SessionRunner | null>(null);

/** Keeps a Session going for as long as the app is open, whatever screen is on show. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const phone = usePhone();
  const saved = useSavedDataStore();
  const [runner] = useState(() => createSessionRunner(phone, saved));
  useEffect(() => runner.close, [runner]);
  // Before anything is drawn, so that one from an earlier day isn't offered for a moment
  useLayoutEffect(() => {
    runner.endFromEarlierDay();
    return phone.clock.onTick(runner.endFromEarlierDay);
  }, [runner, phone]);
  return <SessionContext.Provider value={runner}>{children}</SessionContext.Provider>;
}

/** The Session the app was closed on, if the user has yet to say what to do with it. */
export function useInterruptedSession() {
  const { onChange, interrupted, carryOn, endInterrupted } = useRunner();
  return { interrupted: useSyncExternalStore(onChange, interrupted), carryOn, endInterrupted };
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
    session: useWhileShowing(runner.onChange, runner.current),
    completeSet: runner.completeSet,
    skip: runner.skip,
    addToRest: runner.addToRest,
    ready: runner.ready,
    pause: runner.pause,
    resume: runner.resume,
    reorder: runner.reorder,
    endEarly: runner.endEarly,
    correct: runner.correct,
    unlessDoubleTap: runner.unlessDoubleTap,
    unlessJustMoved: runner.unlessJustMoved,
    /** Starts one of a day's Workouts as it is planned now. Says whether it did. */
    start(day: Day, slot: number) {
      const planned = workoutOn(planIn(saved.current(), slot), day)?.items ?? [];
      return runner.start(
        day,
        slot,
        planned.map((item): SessionItem => {
          if (item.kind === 'rest') return { ...item, skipped: false };
          const { name, category } = find(item.exerciseId);
          return { ...item, name, category, result: { sets: [], weight: item.target.weight }, skipped: false };
        }),
      );
    },
  };
}

/** How the run going on is being measured. Follows every reading. */
export function useRun() {
  useSessionTime();
  return useRunner().run();
}

/** The time by the Session's own clock, in milliseconds. Follows every second, beep and GPS reading, while its screen shows. */
export function useSessionTime() {
  const { clock } = usePhone();
  const runner = useRunner();
  const showing = useShowing();
  const [, redraw] = useState(0);
  useEffect(() => {
    const again = () => {
      if (showing.isShowing()) redraw((count) => count + 1);
    };
    const stops = [clock.onTick(again), runner.onChange(again), showing.onChange(again)];
    return () => stops.forEach((stop) => stop());
  }, [clock, runner, showing]);
  return runner.now();
}
