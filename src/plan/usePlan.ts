import { useSavedData } from '../data/SavedDataContext';
import type { SavedData } from '../data/savedData';
import { usePhone, useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from './day';
import type { TimeOfDay } from './timeOfDay';
import { tidy, type ExerciseItem, type RestItem, type Workout, type WorkoutItem } from './workout';

export type PlannedExercise = Omit<ExerciseItem, 'id' | 'kind'>;

/** The one way to look up what is planned for a day. Undefined if nothing is. */
export const workoutOn = ({ workouts }: Pick<SavedData, 'workouts'>, day: Day): Workout | undefined => workouts[day];

/** What is planned for one day, and the ways to change it. The plan of a day that is over never changes. */
export function usePlan(day: Day) {
  const { data, save } = useSavedData();
  const { clock } = usePhone();
  const today = dayOf(useToday());
  const { workouts, nextItemId, settings } = data;
  const workout = workoutOn(data, day);
  const items = workout?.items ?? [];

  function saveWorkout(changed: Workout, idsUsed = 0) {
    // Asks the clock itself, because the screen may not have noticed midnight yet
    if (day < dayOf(clock.now())) return;
    save({ workouts: withWorkout(workouts, day, changed), nextItemId: nextItemId + idsUsed });
  }

  const saveItems = (changed: WorkoutItem[], idsUsed?: number) =>
    saveWorkout({ time: workout?.time ?? null, items: tidy(changed) }, idsUsed);

  return {
    workout,
    /** Whether the day is over, so that nothing here changes it any more. */
    isOver: day < today,
    /** Goes at the end, after an automatic Rest unless those are turned off. */
    addExercise(planned: PlannedExercise) {
      const rest: RestItem = { id: nextItemId + 1, kind: 'rest', seconds: settings.defaultRest };
      const exercise: ExerciseItem = { ...planned, id: nextItemId, kind: 'exercise' };
      saveItems([...items, ...(settings.automaticRests ? [rest] : []), exercise], 2);
    },
    addRestAfter(itemId: number) {
      const rest: RestItem = { id: nextItemId, kind: 'rest', seconds: settings.defaultRest };
      saveItems(items.flatMap((item) => (item.id === itemId ? [item, rest] : [item])), 1);
    },
    change(changed: WorkoutItem) {
      saveItems(items.map((item) => (item.id === changed.id ? changed : item)));
    },
    /** Removing an Exercise between two Rests keeps the first of them. */
    remove(itemId: number) {
      saveItems(items.filter((item) => item.id !== itemId));
    },
    /** Takes one of the orders from `ordersFor`. */
    reorder: (ordered: WorkoutItem[]) => saveItems(ordered),
    setTime: (time: TimeOfDay | null) => saveWorkout({ time, items }),
  };
}

type Workouts = Record<Day, Workout>;

/** A Workout with nothing left in it is gone, so its day is simply not planned. */
function withWorkout(workouts: Workouts, day: Day, workout: Workout): Workouts {
  const { [day]: _, ...others } = workouts;
  return workout.items.length > 0 ? { ...others, [day]: workout } : others;
}

/** Takes an Exercise out of the plans from one day on. Earlier days keep it. */
export function withoutExercise(workouts: Workouts, exerciseId: number, from: Day): Workouts {
  return Object.entries(workouts).reduce((kept, [day, workout]) => {
    if (day < from) return kept;
    const items = workout.items.filter((item) => item.kind === 'rest' || item.exerciseId !== exerciseId);
    return withWorkout(kept, day, { ...workout, items: tidy(items) });
  }, workouts);
}
