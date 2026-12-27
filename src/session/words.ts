import { isFinished, type Part, type SessionInProgress, type SessionItem } from './session';

/** What the user is doing now: "Sit-ups", "Rest" or "Get ready". After a run it waits for them. */
export function nameOf({ items }: SessionInProgress, part: Part) {
  if (part.kind === 'countdown') return 'Get ready';
  if (part.kind === 'held') return 'Ready when you are';
  const item = items[part.item];
  return part.kind === 'exercise' && item.kind === 'exercise' ? item.name : 'Rest';
}

/** How far along they are: "2 of 5 exercises", "Sit-ups, set 1 of 3 done" */
export function progressOf({ items, part }: SessionInProgress) {
  const all = countExercises(items);
  if (part.kind === 'countdown') return all;

  const item = items[part.item];
  const place = exercisesIn(items.slice(0, part.item + 1));
  if (item.kind === 'rest' || part.kind === 'held') return `${items.filter(isFinished).length} of ${all} done`;
  const set = `set ${part.set + 1} of ${item.target.sets}`;
  if (part.kind === 'rest') return `${item.name}, ${set} done`;
  return item.target.sets > 1 ? `${place} of ${all}, ${set}` : `${place} of ${all}`;
}

const exercisesIn = (items: SessionItem[]) => items.filter(({ kind }) => kind === 'exercise').length;

/** "5 exercises" */
export function countExercises(items: SessionItem[]) {
  const count = exercisesIn(items);
  return `${count} ${count === 1 ? 'exercise' : 'exercises'}`;
}

/** "Sit-ups" becomes "sit-ups", but "TRX rows" stays as it is. */
export const midSentence = (name: string) =>
  /^[A-Z][A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
