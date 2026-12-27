import { useSavedData } from '../data/SavedDataContext';
import { withoutGoalsOf } from '../goals/goal';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { withoutExercise } from '../plan/plan';
import type { CompleteDraft, Exercise } from './exercise';

/** The user's library, and the ways to change it. */
export function useExercises() {
  const { data, save } = useSavedData();
  const { exercises, nextExerciseId, deletedExercises, goals } = data;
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
    /** Also takes it out of today's and later plans, and ends its Repeats and Goals. */
    remove(id: number) {
      const { workouts, repeatingItems, usualTimes, nextItemId } = withoutExercise(data, id, today);
      save({
        exercises: exercises.filter((exercise) => exercise.id !== id),
        deletedExercises: [...deletedExercises, ...exercises.filter((exercise) => exercise.id === id)],
        workouts,
        repeatingItems,
        usualTimes,
        nextItemId,
        goals: withoutGoalsOf(goals, id, today),
      });
    },
  };
}

function tidy(exercise: Exercise): Exercise {
  return { ...exercise, name: exercise.name.trim(), description: exercise.description.trim() };
}
