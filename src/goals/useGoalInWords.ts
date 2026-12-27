import { useAmounts } from '../amounts/useAmounts';
import type { GoalPeriod } from './goal';
import type { GoalProgress } from './progress';

export const goalNames: Record<GoalPeriod, string> = { week: 'Weekly', month: 'Monthly', year: 'Yearly' };

/** How far a Goal got, in the chosen units. */
export function useGoalInWords() {
  const { totalInWords } = useAmounts();

  return {
    /** "52 of 100 reps", "25 minutes of 1 hour" */
    amounts({ goal: { type, amount }, done }: GoalProgress) {
      const words = totalInWords({ type, amount: done });
      // Only a time has more than one unit, so only there both amounts need theirs
      return `${type === 'time' ? words : words.split(' ')[0]} of ${totalInWords({ type, amount })}`;
    },

    /** For a period still going on: "48 reps to go", "Reached, with 12 reps more" */
    status({ goal: { type, amount }, done, isReached }: GoalProgress) {
      const difference = totalInWords({ type, amount: Math.abs(done - amount) });
      const isNothing = difference.startsWith('0 '); // As far as can be shown
      if (isReached) return isNothing ? 'Reached' : `Reached, with ${difference} more`;
      return isNothing ? 'Almost there' : `${difference} to go`;
    },
  };
}
