import { useAmounts } from '../amounts/useAmounts';
import type { SessionExercise } from './session';

/** What was done of an Exercise: "3 sets of 10", "10, 8 reps, 2 of 3 sets", "Skipped" */
export function useResultInWords() {
  const { setsInWords } = useAmounts();
  return ({ target, result, skipped }: SessionExercise) => {
    const { sets, weight } = result;
    if (sets.length === 0) return skipped ? 'Skipped' : 'Not done';
    const words = setsInWords(target.type, sets.map((set) => set[target.type] ?? 0), weight);
    return sets.length < target.sets ? `${words}, ${sets.length} of ${target.sets} sets` : words;
  };
}
