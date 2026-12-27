import { dateOf, dayBefore, daysBetween, lastDateOf, monthOf, WEEKDAYS, weekdayOf, type Day } from './day';
import { same } from './same';
import type { ExerciseItem } from './workout';

export const EVERY = ['day', 'other-day', 'week', 'month'] as const;
export type Every = (typeof EVERY)[number];

export interface Repeat {
  every: Every;
  /** The day it is counted from: every other day from here, on its weekday, or on its date. */
  anchor: Day;
}

export type PlannedExercise = Omit<ExerciseItem, 'id' | 'kind'>;

/**
 * A Workout Item that Repeats, stored once however many days it falls on. Changing it for "this
 * and future days" ends one part and starts the next, so the days before keep what they had.
 */
export interface RepeatingItem {
  /** Also the id of the item on each day it falls on. */
  id: number;
  /** The id of the Rest before it on each of those days. */
  restId: number;
  /** The last day it can fall on. Null means it goes on. */
  until: Day | null;
  /** Oldest first. Each lasts until the next one starts. There is always at least one. */
  parts: RepeatingPart[];
}

export interface RepeatingPart {
  from: Day;
  repeat: Repeat;
  planned: PlannedExercise;
  /** The seconds of Rest before it, on days when it isn't the first. Null means none. */
  rest: number | null;
  /** Where it comes among other repeating items: those with lower numbers are first. */
  place: number;
}

export type PartChanges = Partial<Omit<RepeatingPart, 'from'>>;

const partIn = ({ until, parts }: RepeatingItem, day: Day) =>
  until !== null && day > until ? undefined : parts.findLast(({ from }) => from <= day);

/** What a repeating item is on a day, or undefined if it doesn't fall on it. */
export function partOn(item: RepeatingItem, day: Day) {
  const part = partIn(item, day);
  return part && fallsOn(part.repeat, day) ? part : undefined;
}

/** Days before the anchor are never asked about, since no part starts before it. */
function fallsOn({ every, anchor }: Repeat, day: Day) {
  switch (every) {
    case 'day':
      return true;
    case 'other-day':
      return daysBetween(anchor, day) % 2 === 0;
    case 'week':
      return weekdayOf(day) === weekdayOf(anchor);
    case 'month':
      // The 31st is the last day of a shorter month
      return dateOf(day) === Math.min(dateOf(anchor), lastDateOf(monthOf(day)));
  }
}

/**
 * Changes a repeating item from one day on. A part already planned to start later follows, except
 * in what it was given differently on purpose.
 */
export function changedFrom(item: RepeatingItem, day: Day, changes: PartChanges): RepeatingItem {
  const now = partIn(item, day);
  if (!now) return item;
  const keys = (Object.keys(changes) as (keyof PartChanges)[]).filter((key) => !same(now[key], changes[key]));
  if (keys.length === 0) return item;
  const follow = (part: RepeatingPart) =>
    keys.reduce((kept, key) => (same(part[key], now[key]) ? { ...kept, [key]: changes[key] } : kept), part);
  return {
    ...item,
    parts: item.parts.flatMap((part) => {
      if (part !== now) return [part.from > day ? follow(part) : part];
      const changed = { ...follow(part), from: day };
      return part.from < day ? [part, changed] : [changed];
    }),
  };
}

/** Lets a repeating item go no further than a day. Null if nothing is left of it. */
export function endedOn(item: RepeatingItem, until: Day | null): RepeatingItem | null {
  const parts = item.parts.filter(({ from }) => until === null || from <= until);
  return parts.length > 0 ? { ...item, until, parts } : null;
}

export const endedBefore = (item: RepeatingItem, day: Day) =>
  item.until !== null && item.until < day ? item : endedOn(item, dayBefore(day));

export const everyLabels: Record<Every, string> = {
  day: 'Daily',
  'other-day': 'Every other day',
  week: 'Weekly',
  month: 'Monthly',
};

/** "Weekly, on Thursdays" */
export function repeatInWords({ every, anchor }: Repeat) {
  if (every === 'week') return `Weekly, on ${WEEKDAYS[weekdayOf(anchor)]}s`;
  if (every !== 'month') return everyLabels[every];
  const date = dateOf(anchor);
  return `Monthly, on the ${ordinal(date)}${date > 28 ? ', or the last day of shorter months' : ''}`;
}

function ordinal(number: number) {
  const isTeen = number > 10 && number < 14;
  return `${number}${(!isTeen && { 1: 'st', 2: 'nd', 3: 'rd' }[number % 10]) || 'th'}`;
}
