import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useSavedDataStore } from '../data/SavedDataContext';
import { usePhone } from '../phone/PhoneContext';
import { watchForReachedGoals, type ReachedGoals } from './reachedGoals';

const ReachedGoalsContext = createContext<ReachedGoals | null>(null);

/** Goes around whatever changes Sessions, so that it is watching before anything does. */
export function ReachedGoalsProvider({ children }: { children: ReactNode }) {
  const saved = useSavedDataStore();
  const { clock } = usePhone();
  const [goals] = useState(() => watchForReachedGoals(saved, clock));
  useEffect(() => goals.stop, [goals]);
  return <ReachedGoalsContext.Provider value={goals}>{children}</ReachedGoalsContext.Provider>;
}

/** The Goals to celebrate now, and a way to say that they have been. */
export function useReachedGoals() {
  const goals = useContext(ReachedGoalsContext);
  if (!goals) throw new Error('Reached Goals must be used inside ReachedGoalsProvider');
  return { reached: useSyncExternalStore(goals.onChange, goals.current), clear: goals.clear };
}
