import { useAmounts } from '../amounts/useAmounts';
import type { SessionExercise } from './session';

/** Said of a run whose distance the user should look at. */
export const MAY_BE_OFF = 'GPS was weak. Check the distance';

/** What was done of an Exercise: "3 sets of 10", "10, 8 reps, 2 of 3 sets", "1 mile in 10 minutes", "Skipped" */
export function useResultInWords() {
  const { setsInWords } = useAmounts();
  return ({ target, result, skipped }: SessionExercise) => {
    const { sets, weight, mayBeOff } = result;
    if (sets.length === 0) return skipped ? 'Skipped' : 'Not done';
    const words = setsInWords(target.type, sets, weight);
    const count = sets.length < target.sets ? `, ${sets.length} of ${target.sets} sets` : '';
    return `${words}${count}${mayBeOff ? `. ${MAY_BE_OFF}` : ''}`;
  };
}
