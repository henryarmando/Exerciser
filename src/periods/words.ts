import { dateInWords, dateOf, monthInWords, monthOf, WEEKDAYS, weekdayOf, type Day } from '../plan/day';
import { periodsAgo, type Period } from './period';

const yearOf = (day: Day) => day.slice(0, 4);

/** "Thursday 24 December", "21 to 27 December", "December 2026", "2026". Days say their year if it isn't this one. */
export function periodInWords({ kind, first, last }: Period, today: Day): string {
  if (kind === 'year') return yearOf(first);
  if (kind === 'month') return monthInWords(monthOf(first));

  const isOneYear = yearOf(first) === yearOf(last);
  const year = isOneYear && yearOf(last) === yearOf(today) ? '' : ` ${yearOf(last)}`;
  const end = `${dateInWords(last)}${year}`;
  if (kind === 'day') return `${WEEKDAYS[weekdayOf(first)]} ${end}`;
  if (!isOneYear) return `${dateInWords(first)} ${yearOf(first)} to ${end}`;
  return `${monthOf(first) === monthOf(last) ? dateOf(first) : dateInWords(first)} to ${end}`;
}

/** A single day, seen from today: "Thursday 24 December", or with its year if it isn't this one. */
export const dayInWordsFrom = (today: Day, day: Day) => periodInWords({ kind: 'day', first: day, last: day }, today);

/** "This week", "Last month", "3 years ago", "Yesterday" */
export function howLongAgo(period: Period, today: Day): string {
  const { kind } = period;
  const ago = periodsAgo(period, today);
  if (ago > 1) return `${ago} ${kind}s ago`;
  if (kind === 'day') return ago === 1 ? 'Yesterday' : 'Today';
  return ago === 1 ? `Last ${kind}` : `This ${kind}`;
}

/** Under a chart's column, which is narrow: "Thu" in a week, "24" in a month, "D" in a year. */
export function shortNameOf(part: Period, whole: Period): string {
  if (part.kind === 'month') return monthInWords(monthOf(part.first)).charAt(0);
  return whole.kind === 'week' ? WEEKDAYS[weekdayOf(part.first)].slice(0, 3) : String(dateOf(part.first));
}
