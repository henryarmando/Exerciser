import { weekdayOf, type Day } from './day';
import { changedFrom, endedBefore, endedOn, partOn, type Every, type PartChanges, type PlannedExercise, type RepeatingItem } from './repeat';
import { same } from './same';
import type { TimeOfDay } from './timeOfDay';
import { outlineOf, tidy, type ExerciseItem, type Workout, type WorkoutItem } from './workout';

/**
 * What is planned for one of the Workouts of each day. A day can have several, and each has a plan
 * like this, in which it is the only one. A day is worked out from what Repeats, unless it was changed by hand or has items
 * of its own. Then its Workout is stored in `workouts`, whole, with copies of the repeating items.
 *
 * Every change here is for one day, or for that day and later ones. Days before it stay the same.
 */
export interface WorkoutPlan {
  workouts: Record<Day, Workout>;
  repeatingItems: RepeatingItem[];
  usualTimes: UsualTime[];
}

/** With the id for the next item, which all plans share. */
export type Plan = WorkoutPlan & { nextItemId: number };

export interface Plans {
  /** By slot. */
  plans: WorkoutPlan[];
  nextItemId: number;
}

const EMPTY: WorkoutPlan = { workouts: {}, repeatingItems: [], usualTimes: [] };

/** The plan in one slot. One that was never used is empty. */
export const planIn = ({ plans }: Pick<Plans, 'plans'>, slot: number): WorkoutPlan => plans[slot] ?? EMPTY;

/** Puts a changed plan back in its slot. */
export function withPlan({ plans }: Plans, slot: number, { nextItemId, ...changed }: Plan): Plans {
  const { workouts, repeatingItems, usualTimes } = changed;
  const all = Array.from({ length: Math.max(plans.length, slot + 1) }, (_, index) =>
    index === slot ? { workouts, repeatingItems, usualTimes } : planIn({ plans }, index),
  );
  return { plans: all, nextItemId };
}

/** The set time of days on which something Repeats. The last one in the list for a day counts. */
export interface UsualTime {
  from: Day;
  /** Numbered as in `weekdayOf`. Null means every day. */
  weekday: number | null;
  /** Null means Any Time. */
  time: TimeOfDay | null;
}

/** The one way to look up what is planned for a day. Undefined if nothing is. */
export function workoutOn(plan: WorkoutPlan, day: Day): Workout | undefined {
  const workout = listOn(plan, day);
  return workout.items.length > 0 ? workout : undefined;
}

/** As `workoutOn`, but a day with nothing planned has an empty Workout. */
export const listOn = (plan: WorkoutPlan, day: Day): Workout => plan.workouts[day] ?? usualOn(plan, day);

/** What Repeats on a day, in order. */
function repeatingOn({ repeatingItems }: WorkoutPlan, day: Day) {
  return repeatingItems
    .flatMap((item) => {
      const part = partOn(item, day);
      return part ? [{ ...part, id: item.id, restId: item.restId }] : [];
    })
    .sort((a, b) => a.place - b.place);
}

type OnDay = ReturnType<typeof repeatingOn>[number];

const itemOf = ({ id, planned }: OnDay): ExerciseItem => ({ ...planned, id, kind: 'exercise' });
const restOf = (id: number, seconds: number | null): WorkoutItem[] =>
  seconds === null ? [] : [{ id, kind: 'rest', seconds }];

/** What a day is if nobody changes it by hand. */
function usualOn(plan: WorkoutPlan, day: Day): Workout {
  const repeating = repeatingOn(plan, day);
  if (repeating.length === 0) return { time: null, items: [] };
  const weekday = weekdayOf(day);
  const usual = plan.usualTimes.findLast(
    (each) => each.from <= day && (each.weekday === null || each.weekday === weekday),
  );
  return {
    time: usual?.time ?? null,
    items: tidy(repeating.flatMap((each) => [...restOf(each.restId, each.rest), itemOf(each)])),
  };
}

/** Changes one day only. */
export function withWorkout(plan: Plan, day: Day, workout: Workout): Plan {
  const { [day]: _, ...workouts } = plan.workouts;
  const usual = usualOn(plan, day);
  // Back to what it would be anyway, so there is nothing of its own to store
  const isUsual =
    workout.items.length === 0 ? usual.items.length === 0 : same(withoutRestIds(workout), withoutRestIds(usual));
  return { ...plan, workouts: isUsual ? workouts : { ...workouts, [day]: workout } };
}

const withoutRestIds = ({ time, items }: Workout) => ({
  time,
  items: items.map((item) => (item.kind === 'rest' ? item.seconds : item)),
});

/** What Repeats that starts on a day, as something already in that day's Workout. */
export function startRepeating(
  plan: Plan,
  day: Day,
  itemId: number,
  { every, until }: { every: Every; until: Day | null },
  usualRest: number | null,
): Plan {
  const { exercises, gaps } = outlineOf(listOn(plan, day).items);
  const index = exercises.findIndex(({ id }) => id === itemId);
  const { id, kind, ...planned } = exercises[index];
  const repeating = new Map(repeatingOn(plan, day).map((each) => [each.id, each.place]));
  const placeOf = (item: ExerciseItem) => repeating.get(item.id);
  const item: RepeatingItem = {
    id,
    restId: plan.nextItemId,
    until,
    parts: [
      {
        from: day,
        repeat: { every, anchor: day },
        planned,
        rest: index === 0 ? usualRest : (gaps[index - 1]?.seconds ?? null),
        place: placeBetween(
          placesFrom(plan.repeatingItems, day),
          exercises.slice(0, index).map(placeOf).findLast((place) => place !== undefined),
          exercises.slice(index + 1).map(placeOf).find((place) => place !== undefined),
        ),
      },
    ],
  };
  const after = { ...plan, repeatingItems: [...plan.repeatingItems, item], nextItemId: plan.nextItemId + 1 };
  return followed(plan, after, day);
}

interface RepeatingChanges {
  planned: PlannedExercise;
  every: Every;
  until: Day | null;
}

/** Changes a repeating item, and its Repeat, on this and future days. */
export function changeRepeating(plan: Plan, day: Day, itemId: number, changes: RepeatingChanges): Plan {
  const { planned, every, until } = changes;
  const before = withItems(plan, day, (item) => (item.id === itemId ? [{ ...planned, id: itemId, kind: 'exercise' }] : [item]));
  return changeItem(before, day, itemId, (item) => {
    const now = partOn(item, day)!.repeat;
    // The same Repeat stays counted from where it was, so the 31st is still the 31st in February
    const repeat = every === now.every ? now : { every, anchor: day };
    const changed = changedFrom(item, day, { planned, repeat });
    return until === item.until ? changed : endedOn(changed, until);
  });
}

/** Changes the Rest before a repeating item on this and future days. Null takes it away. */
export function changeRest(plan: Plan, day: Day, restId: number, seconds: number | null): Plan {
  const { exercises, gaps } = outlineOf(listOn(plan, day).items);
  const next = exercises[gaps.findIndex((rest) => rest?.id === restId) + 1];
  const before = withItems(plan, day, (item) => (item.id === restId ? restOf(restId, seconds) : [item]));
  return changeItem(before, day, next.id, (item) => changedFrom(item, day, { rest: seconds }));
}

/** Takes a repeating item out of this and future days. */
export const removeRepeating = (plan: Plan, day: Day, itemId: number) =>
  changeItem(plan, day, itemId, (item) => endedBefore(item, day));

/** Ends a Repeat, leaving the item on this day alone. */
export function stopRepeating(plan: Plan, day: Day, itemId: number, planned: PlannedExercise): Plan {
  const single: ExerciseItem = { ...planned, id: plan.nextItemId, kind: 'exercise' };
  const before = withItems(plan, day, (item) => (item.id === itemId ? [single] : [item]));
  return removeRepeating({ ...before, nextItemId: plan.nextItemId + 1 }, day, itemId);
}

/** Sets the time of this and future days, or of those on the same weekday. */
export function setUsualTime(plan: Plan, day: Day, which: 'weekday' | 'all', time: TimeOfDay | null): Plan {
  const weekday = which === 'all' ? null : weekdayOf(day);
  const before = withWorkout(plan, day, { ...listOn(plan, day), time });
  const others = plan.usualTimes.filter(
    (each) => each.from < day || (weekday !== null && each.weekday !== weekday),
  );
  return followed(before, { ...before, usualTimes: [...others, { from: day, weekday, time }] }, day);
}

/** Takes an Exercise out of every plan from one day on. Earlier days keep it. */
export const withoutExercise = (all: Plans, exerciseId: number, from: Day): Plans =>
  all.plans.reduce<Plans>(
    (kept, plan, slot) =>
      withPlan(kept, slot, withoutExerciseIn({ ...plan, nextItemId: kept.nextItemId }, exerciseId, from)),
    { plans: all.plans, nextItemId: all.nextItemId },
  );

function withoutExerciseIn(plan: Plan, exerciseId: number, from: Day): Plan {
  const repeatingItems = plan.repeatingItems.flatMap(
    (item) => (item.parts[0].planned.exerciseId === exerciseId ? endedBefore(item, from) : item) ?? [],
  );
  const after = followed(plan, { ...plan, repeatingItems }, from);
  return Object.keys(after.workouts)
    .filter((day) => day >= from)
    .reduce(
      (kept, day) => withItems(kept, day, (item) => (item.kind === 'exercise' && item.exerciseId === exerciseId ? [] : [item])),
      after,
    );
}

/** What a day's own order and Rests say about its repeating items. */
function arrangementOf(plan: Plan, day: Day, items: WorkoutItem[]) {
  const repeating = new Map(repeatingOn(plan, day).map((each) => [each.id, each]));
  const { exercises, gaps } = outlineOf(items);
  return exercises.flatMap((exercise, index) => {
    const part = repeating.get(exercise.id);
    if (!part) return [];
    const isBetween = index > 0 && repeating.has(exercises[index - 1].id);
    // A Rest beside an item of this day alone says nothing about other days
    return [{ ...part, seen: isBetween ? (gaps[index - 1]?.seconds ?? null) : undefined }];
  });
}

/** Whether a Rest is between two repeating items, so that other days have it too. */
export function isRepeatingRest(plan: Plan, day: Day, restId: number) {
  const { items } = listOn(plan, day);
  const next = items[items.findIndex(({ id }) => id === restId) + 1];
  return arrangementOf(plan, day, items).some(({ id, seen }) => id === next?.id && seen !== undefined);
}

/**
 * Gives future days the order and Rests this day has been given since it had the items in `since`.
 * Returns the very same plan if that makes no difference to them.
 */
export function arrangeFutureDays(plan: Plan, day: Day, since: WorkoutItem[]): Plan {
  const now = arrangementOf(plan, day, listOn(plan, day).items);
  const was = arrangementOf(plan, day, since);
  const isMoved = !same(now.map(({ id }) => id), was.filter(({ id }) => now.some((each) => each.id === id)).map(({ id }) => id));
  const places = isMoved ? placesInOrder(plan, day, now) : new Map<number, number>();
  const changes = new Map<number, PartChanges>();
  for (const { id, seen, rest, place } of now) {
    const isNewRest = seen !== undefined && seen !== rest && seen !== was.find((each) => each.id === id)?.seen;
    const wanted = places.get(id) ?? place;
    if (isNewRest || wanted !== place) changes.set(id, { place: wanted, rest: isNewRest ? seen : rest });
  }
  if (changes.size === 0) return plan;
  const repeatingItems = plan.repeatingItems.map((item) => changedFrom(item, day, changes.get(item.id) ?? {}));
  return followed(plan, { ...plan, repeatingItems }, day);
}

/** Places that put items in this order, moving as few as possible, so other days change least. */
function placesInOrder({ repeatingItems }: Plan, day: Day, ordered: OnDay[]): Map<number, number> {
  const staying = new Set(longestRising(ordered.map(({ place }) => place)));
  const places = new Map(ordered.map(({ id, place }) => [id, place]));
  ordered.forEach(({ id }, index) => {
    if (staying.has(index)) return;
    const next = ordered.find((_, other) => other > index && staying.has(other));
    const others = [
      ...placesFrom(repeatingItems.filter((item) => item.id !== id), day),
      ...ordered.filter((each) => each.id !== id).map((each) => places.get(each.id)!),
    ];
    places.set(id, placeBetween(others, places.get(ordered[index - 1]?.id), next?.place));
  });
  return places;
}

const placesFrom = (repeatingItems: RepeatingItem[], day: Day) =>
  repeatingItems
    .filter(({ until }) => until === null || until >= day)
    .flatMap(({ parts }) => parts.map(({ place }) => place));

/** Right after the one before, or else right before the one after. At the very end if nothing follows. */
function placeBetween(others: number[], before: number | undefined, after: number | undefined) {
  if (after === undefined) return Math.max(0, ...others) + 1;
  if (before !== undefined) {
    const higher = others.filter((place) => place > before);
    return higher.length > 0 ? (before + Math.min(...higher)) / 2 : before + 1;
  }
  const lower = others.filter((place) => place < after);
  return lower.length > 0 ? (Math.max(...lower) + after) / 2 : after - 1;
}

/** The indexes of the longest run of rising numbers, with gaps allowed. */
function longestRising(numbers: number[]): number[] {
  const runs: number[][] = [];
  numbers.forEach((number, index) => {
    const best = runs
      .filter((run) => numbers[run[run.length - 1]] < number)
      .reduce<number[]>((longest, run) => (run.length > longest.length ? run : longest), []);
    runs.push([...best, index]);
  });
  return runs.reduce((longest, run) => (run.length > longest.length ? run : longest), []);
}

function withItems(plan: Plan, day: Day, change: (item: WorkoutItem) => WorkoutItem[]): Plan {
  const { time, items } = listOn(plan, day);
  return withWorkout(plan, day, { time, items: tidy(items.flatMap(change)) });
}

function changeItem(plan: Plan, day: Day, itemId: number, change: (item: RepeatingItem) => RepeatingItem | null): Plan {
  const repeatingItems = plan.repeatingItems.flatMap((item) => (item.id === itemId ? change(item) : item) ?? []);
  return followed(plan, { ...plan, repeatingItems }, day);
}

/**
 * Lets days with a stored Workout follow a change to what Repeats, from one day on. Whatever a day
 * still has as it usually was becomes as it usually is now. Whatever was changed by hand stays.
 */
function followed(before: Plan, after: Plan, from: Day): Plan {
  return Object.keys(before.workouts)
    .filter((day) => day >= from)
    .reduce((plan, day) => {
      const { workout, nextItemId } = follow(before, plan, day);
      return withWorkout({ ...plan, nextItemId }, day, workout);
    }, after);
}

function follow(before: Plan, after: Plan, day: Day) {
  const own = before.workouts[day];
  const [was, is] = [before, after].map((plan) => new Map(repeatingOn(plan, day).map((each) => [each.id, each])));
  const { exercises, gaps } = outlineOf(own.items);
  let list = exercises
    // Undefined means the first, which has no Rest before it to compare
    .map((item, index) => ({ item, rest: index === 0 ? undefined : gaps[index - 1] }))
    .filter(({ item }) => !was.has(item.id) || is.has(item.id));

  const ids = new Set(list.map(({ item }) => item.id));
  const inBoth = (plan: typeof was) => [...plan.keys()].filter((id) => ids.has(id) && was.has(id) && is.has(id));
  const isShared = ({ item }: (typeof list)[number]) => was.has(item.id) && is.has(item.id);
  if (same(list.filter(isShared).map(({ item }) => item.id), inBoth(was))) {
    const ordered = inBoth(is).map((id) => list.find(({ item }) => item.id === id)!);
    list = list.map((each) => (isShared(each) ? ordered.shift()! : each));
  }

  let { nextItemId } = after;
  list = list.map((each) => {
    const [old, now] = [was.get(each.item.id), is.get(each.item.id)];
    if (!old || !now) return each;
    const followsRest = each.rest === undefined || (each.rest?.seconds ?? null) === old.rest;
    return {
      item: same(each.item, itemOf(old)) ? itemOf(now) : each.item,
      rest: followsRest ? newRest(now) : each.rest,
    };
  });

  const order = [...is.keys()];
  order.forEach((id, index) => {
    if (was.has(id) || ids.has(id)) return; // There already, or taken out by hand
    const added = { item: itemOf(is.get(id)!), rest: newRest(is.get(id)!) };
    const previous = list.findLastIndex(({ item }) => order.indexOf(item.id) !== -1 && order.indexOf(item.id) < index);
    const next = list.findIndex(({ item }) => order.indexOf(item.id) > index);
    const at = previous !== -1 ? previous + 1 : next !== -1 ? next : list.length;
    list.splice(at, 0, added);
  });

  function newRest({ restId, rest }: OnDay) {
    return rest === null ? null : { id: restId, kind: 'rest' as const, seconds: rest };
  }

  // A Rest moved by hand to before another item still has its id
  const used = new Set<number>();
  const items = tidy(list.flatMap(({ item, rest }) => (rest ? [rest, item] : [item]))).map((item) => {
    const isTaken = used.has(item.id);
    used.add(item.id);
    return isTaken ? { ...item, id: nextItemId++ } : item;
  });
  const [usualTime, newTime] = [usualOn(before, day).time, usualOn(after, day).time];
  // Once nothing Repeats on it, what is left keeps the time it had
  const followsTime = is.size > 0 && own.time === usualTime;
  return { workout: { time: followsTime ? newTime : own.time, items }, nextItemId };
}
