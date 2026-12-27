import { useCallback, useMemo } from 'react';

import { useSavedData } from '../data/SavedDataContext';
import { usePhone, useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from './day';
import {
  arrangeFutureDays,
  changeRepeating,
  changeRest,
  isRepeatingRest,
  listOn,
  removeRepeating,
  setUsualTime,
  startRepeating,
  stopRepeating,
  withWorkout,
  workoutOn,
  type Plan,
} from './plan';
import { partOn, type Every, type PlannedExercise } from './repeat';
import type { TimeOfDay } from './timeOfDay';
import { tidy, type ExerciseItem, type RestItem, type WorkoutItem } from './workout';

export { workoutOn } from './plan';

/** Which days a change is for: just this one, or also those after it. */
export type Days = 'this' | 'future';

/** How an item is asked to Repeat, or null not to. */
export type WantedRepeat = { every: Every; until: Day | null } | null;

/** What is planned for one day, and the ways to change it. The plan of a day that is over never changes. */
export function usePlan(day: Day) {
  const { data, save } = useSavedData();
  const { clock } = usePhone();
  const today = dayOf(useToday());
  const { nextItemId, settings } = data;
  const { workouts, repeatingItems, usualTimes } = data;
  const plan = useMemo(
    () => ({ workouts, repeatingItems, usualTimes, nextItemId }),
    [workouts, repeatingItems, usualTimes, nextItemId],
  );
  // The same objects until the plan changes, so that what is drawn from them needn't be drawn again
  const { time, items } = useMemo(() => listOn(plan, day), [plan, day]);
  const workout = useMemo(() => workoutOn(plan, day), [plan, day]);

  function savePlan({ workouts, repeatingItems, usualTimes, nextItemId }: Plan) {
    // Asks the clock itself, because the screen may not have noticed midnight yet
    if (day < dayOf(clock.now())) return;
    save({ workouts, repeatingItems, usualTimes, nextItemId });
  }

  const withItems = (changed: WorkoutItem[], idsUsed = 0) =>
    withWorkout({ ...data, nextItemId: nextItemId + idsUsed }, day, { time, items: tidy(changed) });

  const usualRest = settings.automaticRests ? settings.defaultRest : null;
  const repeatOf = useCallback(
    (itemId: number) => {
      const item = repeatingItems.find(({ id }) => id === itemId);
      const part = item && partOn(item, day);
      return part && { ...part.repeat, until: item.until };
    },
    [repeatingItems, day],
  );
  const isRepeating = (itemId: number) => repeatOf(itemId) !== undefined;

  return {
    workout,
    /** Whether the day is over, so that nothing here changes it any more. */
    isOver: day < today,
    /** How an item Repeats. Undefined if it is for this day alone. */
    repeatOf,
    /** Whether a Rest is on other days too. */
    isRepeatingRest: (restId: number) => isRepeatingRest(data, day, restId),
    hasRepeating: items.some(({ id }) => isRepeating(id)),
    /** Goes at the end, after an automatic Rest unless those are turned off. */
    addExercise(planned: PlannedExercise, repeat: WantedRepeat) {
      const rest: RestItem = { id: nextItemId + 1, kind: 'rest', seconds: settings.defaultRest };
      const exercise: ExerciseItem = { ...planned, id: nextItemId, kind: 'exercise' };
      const added = withItems([...items, ...(settings.automaticRests ? [rest] : []), exercise], 2);
      savePlan(repeat ? startRepeating(added, day, exercise.id, repeat, usualRest) : added);
    },
    addRestAfter(itemId: number) {
      const rest: RestItem = { id: nextItemId, kind: 'rest', seconds: settings.defaultRest };
      savePlan(withItems(items.flatMap((item) => (item.id === itemId ? [item, rest] : [item])), 1));
    },
    /** For just this day, an item keeps the Repeat it has, or starts to Repeat if it didn't. */
    changeExercise(id: number, planned: PlannedExercise, days: Days, repeat: WantedRepeat) {
      if (isRepeating(id) && days === 'future') {
        savePlan(repeat ? changeRepeating(data, day, id, { planned, ...repeat }) : stopRepeating(data, day, id, planned));
        return;
      }
      const changed = withItems(items.map((item) => (item.id === id ? { ...planned, id, kind: 'exercise' } : item)));
      savePlan(repeat && !isRepeating(id) ? startRepeating(changed, day, id, repeat, usualRest) : changed);
    },
    changeRest(id: number, seconds: number, days: Days) {
      savePlan(
        days === 'future'
          ? changeRest(data, day, id, seconds)
          : withItems(items.map((item) => (item.id === id ? { id, kind: 'rest', seconds } : item))),
      );
    },
    /** Removing an Exercise between two Rests keeps the first of them. */
    remove(id: number, days: Days) {
      if (days === 'this') savePlan(withItems(items.filter((item) => item.id !== id)));
      else savePlan(isRepeating(id) ? removeRepeating(data, day, id) : changeRest(data, day, id, null));
    },
    /** Takes one of the orders from `ordersFor`. */
    reorder: (ordered: WorkoutItem[]) => savePlan(withItems(ordered)),
    /** Whether future days don't have the order and Rests this day was given since it had these items. */
    differsFromFuture: (since: WorkoutItem[]) => arrangeFutureDays(data, day, since) !== data,
    arrangeFutureDays: (since: WorkoutItem[]) => savePlan(arrangeFutureDays(data, day, since)),
    setTime(time: TimeOfDay | null, days: 'this' | 'weekday' | 'all') {
      savePlan(days === 'this' ? withWorkout(data, day, { time, items }) : setUsualTime(data, day, days, time));
    },
  };
}
