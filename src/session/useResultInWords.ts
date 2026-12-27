import { useAmounts } from '../amounts/useAmounts';
import { isDistanceMissing, type Result, type SessionExercise } from './session';

/** Said of a run whose distance the user should look at. */
export function distanceNote(result: Result) {
  if (isDistanceMissing(result)) return 'GPS found no distance. You can add it';
  return result.mayBeOff ? 'GPS was weak. Check the distance' : null;
}

/** What was done of an Exercise: "3 sets of 10", "10, 8 reps, 2 of 3 sets", "1 mile in 10 minutes", "Skipped", "0.4 miles in 5 minutes, not finished" */
export function useResultInWords() {
  const { setsInWords } = useAmounts();
  return ({ target, result, skipped }: SessionExercise) => {
    const { sets, weight, brokenOff } = result;
    if (sets.length === 0) return skipped ? 'Skipped' : 'Not done';
    const words = setsInWords(target.type, sets, weight);
    const count = brokenOff ? ', not finished' : sets.length < target.sets ? `, ${sets.length} of ${target.sets} sets` : '';
    const note = distanceNote(result);
    return `${words}${count}${note ? `. ${note}` : ''}`;
  };
}
