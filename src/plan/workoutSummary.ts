import { roughDuration } from '../amounts/amounts';
import { estimateSeconds } from './estimate';
import { timeInWords } from './timeOfDay';
import type { Workout } from './workout';

/** "Any time, about 33 minutes" */
export function workoutSummary({ time, items }: Workout) {
  return `${time ? timeInWords(time) : 'Any time'}, ${roughDuration(estimateSeconds(items))}`;
}
