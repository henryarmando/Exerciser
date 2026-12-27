import type { ExerciseItem, WorkoutItem } from './workout';

/** Seconds for one rep, one second and one metre. A steady rep, and a gentle jog of 12 minutes a mile. */
const PACE = { reps: 3, time: 1, distance: 0.45 };

/** About how long the items take, in seconds, including every Rest. */
export function estimateSeconds(items: WorkoutItem[]) {
  return items.reduce((total, item) => total + (item.kind === 'rest' ? item.seconds : secondsFor(item)), 0);
}

function secondsFor({ target, restBetweenSets }: ExerciseItem) {
  return target.sets * target.amount * PACE[target.type] + (target.sets - 1) * restBetweenSets;
}
