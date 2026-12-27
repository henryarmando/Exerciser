import { useSavedData } from '../data/SavedDataContext';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { withoutExercise } from '../plan/usePlan';
import type { CompleteDraft, Exercise } from './exercise';

/** The user's library, and the ways to change it. */
export function useExercises() {
  const { data, save } = useSavedData();
  const { exercises, nextExerciseId, deletedExercises, workouts } = data;
  const today = dayOf(useToday());

  return {
    exercises,
    /** Also finds deleted ones, for plans of days gone by. */
    find: (id: number) => [...exercises, ...deletedExercises].find((exercise) => exercise.id === id)!,
    add(draft: CompleteDraft) {
      save({
        exercises: [...exercises, tidy({ ...draft, id: nextExerciseId })],
        nextExerciseId: nextExerciseId + 1,
      });
    },
    change(id: number, draft: CompleteDraft) {
      save({ exercises: exercises.map((exercise) => (exercise.id === id ? tidy({ ...draft, id }) : exercise)) });
    },
    /** Also takes it out of today's and later plans. */
    remove(id: number) {
      save({
        exercises: exercises.filter((exercise) => exercise.id !== id),
        deletedExercises: [...deletedExercises, ...exercises.filter((exercise) => exercise.id === id)],
        workouts: withoutExercise(workouts, id, today),
      });
    },
  };
}

function tidy(exercise: Exercise): Exercise {
  return { ...exercise, name: exercise.name.trim(), description: exercise.description.trim() };
}
