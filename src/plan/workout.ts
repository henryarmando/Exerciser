import type { TrackingType } from '../exercises/exercise';
import type { TimeOfDay } from './timeOfDay';

/** The length of a new Rest, between Exercises and between Sets, in seconds. */
export const DEFAULT_REST = 60;

/** What is planned for one calendar day. A day with nothing planned has no Workout. */
export interface Workout {
  /** Null means Any Time. */
  time: TimeOfDay | null;
  /** In the order they will be done. Always tidy: see `tidy`. */
  items: WorkoutItem[];
}

export type WorkoutItem = ExerciseItem | RestItem;

export interface ExerciseItem {
  /** Never reused, even on another day or after the item is removed. */
  id: number;
  kind: 'exercise';
  exerciseId: number;
  target: Target;
  /** In seconds. Only matters with more than one Set. */
  restBetweenSets: number;
}

export interface RestItem {
  id: number;
  kind: 'rest';
  seconds: number;
}

export interface Target {
  type: TrackingType;
  /** For each Set, in reps, seconds or metres. */
  amount: number;
  sets: number;
  /** In kilograms. */
  weight: number | null;
}

/**
 * A Workout is its Exercises, with a gap between each two that holds one Rest or nothing.
 * Every change goes through this shape, so a Rest never comes first, last or beside another.
 */
export interface Outline {
  exercises: ExerciseItem[];
  /** One fewer than the Exercises. */
  gaps: (RestItem | null)[];
}

export function outlineOf(items: WorkoutItem[]): Outline {
  const exercises: ExerciseItem[] = [];
  const rests: (RestItem | undefined)[] = [];
  for (const item of items) {
    if (item.kind === 'exercise') exercises.push(item);
    else if (exercises.length > 0) rests[exercises.length - 1] ??= item;
  }
  return { exercises, gaps: exercises.slice(1).map((_, index) => rests[index] ?? null) };
}

function itemsOf({ exercises, gaps }: Outline): WorkoutItem[] {
  return exercises.flatMap((exercise, index) => {
    const rest = gaps[index];
    return rest ? [exercise, rest] : [exercise];
  });
}

/** Drops any Rest at either end, and all but the first of Rests side by side. */
export const tidy = (items: WorkoutItem[]) => itemsOf(outlineOf(items));

/**
 * Every order one item can be moved into, from first to last, including where it is now.
 *
 * Moving an Exercise leaves the Rests where they are: the Exercises shift around them.
 * Moving a Rest puts it in another gap, trading places with a Rest already there.
 */
export function ordersFor(items: WorkoutItem[], id: number): WorkoutItem[][] {
  const { exercises, gaps } = outlineOf(items);
  const moving = exercises.find((item) => item.id === id);
  if (moving) {
    const others = exercises.filter((item) => item !== moving);
    return exercises.map((_, place) =>
      itemsOf({ exercises: [...others.slice(0, place), moving, ...others.slice(place)], gaps }),
    );
  }
  const from = gaps.findIndex((rest) => rest?.id === id);
  return gaps.map((_, to) => {
    const traded = [...gaps];
    [traded[from], traded[to]] = [gaps[to], gaps[from]];
    return itemsOf({ exercises, gaps: traded });
  });
}
