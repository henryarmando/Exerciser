import type { Part, SessionInProgress } from './session';

/** What the user is doing now: "Sit-ups", "Rest" or "Get ready" */
export function nameOf({ items }: SessionInProgress, part: Part) {
  if (part.kind === 'countdown') return 'Get ready';
  const item = items[part.item];
  return part.kind === 'exercise' && item.kind === 'exercise' ? item.name : 'Rest';
}

/** How far along they are: "2 of 5 exercises", "Set 1 of 3 done" */
export function progressOf({ items, part }: SessionInProgress) {
  const total = items.filter(({ kind }) => kind === 'exercise').length;
  const exercises = total === 1 ? 'exercise' : 'exercises';
  if (part.kind === 'countdown') return `${total} ${exercises}`;

  const item = items[part.item];
  const place = items.slice(0, part.item + 1).filter(({ kind }) => kind === 'exercise').length;
  if (item.kind === 'rest') return `${place} of ${total} ${exercises} done`;
  const set = `set ${part.set + 1} of ${item.target.sets}`;
  if (part.kind === 'rest') return `${item.name}, ${set} done`;
  return `${place} of ${total} ${exercises}${item.target.sets > 1 ? `, ${set}` : ''}`;
}
