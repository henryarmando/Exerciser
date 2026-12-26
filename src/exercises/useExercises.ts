import { useSavedData } from '../data/SavedDataContext';
import type { CompleteDraft, Exercise } from './exercise';

/** The user's library, and the ways to change it. */
export function useExercises() {
  const { data, save } = useSavedData();
  const { exercises, nextExerciseId } = data;

  return {
    exercises,
    add(draft: CompleteDraft) {
      save({
        exercises: [...exercises, tidy({ ...draft, id: nextExerciseId })],
        nextExerciseId: nextExerciseId + 1,
      });
    },
    change(id: number, draft: CompleteDraft) {
      save({ exercises: exercises.map((exercise) => (exercise.id === id ? tidy({ ...draft, id }) : exercise)) });
    },
    remove(id: number) {
      save({ exercises: exercises.filter((exercise) => exercise.id !== id) });
    },
  };
}

function tidy(exercise: Exercise): Exercise {
  return { ...exercise, name: exercise.name.trim(), description: exercise.description.trim() };
}
