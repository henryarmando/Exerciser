import { useSavedData } from '../data/SavedDataContext';
import { usePhone } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { withGoal, type GoalKey } from './goal';

export function useGoals() {
  const { data, save } = useSavedData();
  const { clock } = usePhone();
  const { goals } = data;
  // Asks the clock itself, because the screen may not have noticed midnight yet
  const change = (key: GoalKey, amount: number | null) =>
    save({ goals: withGoal(goals, key, dayOf(clock.now()), amount) });
  return {
    goals,
    set: (key: GoalKey, amount: number) => change(key, amount),
    remove: (key: GoalKey) => change(key, null),
  };
}
