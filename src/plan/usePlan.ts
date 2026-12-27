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
  planIn,
  removeRepeating,
  setUsualTime,
  startRepeating,
  stopRepeating,
  withPlan,
  withWorkout,
  workoutOn,
  type Plan,
} from './plan';
import { partOn, type Every, type PlannedExercise } from './repeat';
import type { TimeOfDay } from './timeOfDay';
import { tidy, type ExerciseItem, type RestItem, type WorkoutItem } from './workout';

/** Which days a change is for: just this one, or also those after it. */
export type Days = 'this' | 'future';

/** How an item is asked to Repeat, or null not to. */
export type WantedRepeat = { every: Every; until: Day | null } | null;

/** What is planned for one Workout of a day, and the ways to change it. The plan of a day that is over never changes. */
export function usePlan(day: Day, slot: number) {
  const { data, save } = useSavedData();
  const { clock } = usePhone();
  const today = dayOf(useToday());
  const { nextItemId, settings } = data;
  const own = planIn(data, slot);
  const { repeatingItems } = own;
  const plan = useMemo((): Plan => ({ ...own, nextItemId }), [own, nextItemId]);
  // The same objects until the plan changes, so that what is drawn from them needn't be drawn again
  const { time, items } = useMemo(() => listOn(plan, day), [plan, day]);
  const workout = useMemo(() => workoutOn(plan, day), [plan, day]);

  function savePlan(changed: Plan) {
    // Asks the clock itself, because the screen may not have noticed midnight yet
    if (day < dayOf(clock.now())) return;
    save(withPlan(data, slot, changed));
  }

  const withItems = (changed: WorkoutItem[], idsUsed = 0) =>
    withWorkout({ ...plan, nextItemId: nextItemId + idsUsed }, day, { time, items: tidy(changed) });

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
    isRepeatingRest: (restId: number) => isRepeatingRest(plan, day, restId),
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
        savePlan(repeat ? changeRepeating(plan, day, id, { planned, ...repeat }) : stopRepeating(plan, day, id, planned));
        return;
      }
      const changed = withItems(items.map((item) => (item.id === id ? { ...planned, id, kind: 'exercise' } : item)));
      savePlan(repeat && !isRepeating(id) ? startRepeating(changed, day, id, repeat, usualRest) : changed);
    },
    changeRest(id: number, seconds: number, days: Days) {
      savePlan(
        days === 'future'
          ? changeRest(plan, day, id, seconds)
          : withItems(items.map((item) => (item.id === id ? { id, kind: 'rest', seconds } : item))),
      );
    },
    /** Removing an Exercise between two Rests keeps the first of them. */
    remove(id: number, days: Days) {
      if (days === 'this') savePlan(withItems(items.filter((item) => item.id !== id)));
      else savePlan(isRepeating(id) ? removeRepeating(plan, day, id) : changeRest(plan, day, id, null));
    },
    /** Takes one of the orders from `ordersFor`. */
    reorder: (ordered: WorkoutItem[]) => savePlan(withItems(ordered)),
    /** Whether future days don't have the order and Rests this day was given since it had these items. */
    differsFromFuture: (since: WorkoutItem[]) => arrangeFutureDays(plan, day, since) !== plan,
    arrangeFutureDays: (since: WorkoutItem[]) => savePlan(arrangeFutureDays(plan, day, since)),
    setTime(time: TimeOfDay | null, days: 'this' | 'weekday' | 'all') {
      savePlan(days === 'this' ? withWorkout(plan, day, { time, items }) : setUsualTime(plan, day, days, time));
    },
  };
}
