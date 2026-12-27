import { weekdayOf, type Day } from '../plan/day';
import type { WeekStart } from '../settings/settings';

export const PERIOD_KINDS = ['day', 'week', 'month', 'year'] as const;
export type PeriodKind = (typeof PERIOD_KINDS)[number];

/** A stretch of whole calendar days. Any other object with a first and last day can be reported on too. */
export interface Period {
  kind: PeriodKind;
  first: Day;
  last: Day;
}

/** The day, week, month or year that this day is in. */
export function periodOf(kind: PeriodKind, day: Day, weekStart: WeekStart): Period {
  const [year, month, date] = numbersOf(day);
  switch (kind) {
    case 'day':
      return startingAt(kind, year, month, date);
    case 'week':
      return startingAt(kind, year, month, date - ((weekdayOf(day) - weekStart + 7) % 7));
    case 'month':
      return startingAt(kind, year, month, 1);
    case 'year':
      return startingAt(kind, year, 1, 1);
  }
}

/** The period of the same kind that comes `by` later, or earlier if negative. */
export function periodAfter({ kind, first }: Period, by: number): Period {
  const [year, month, date] = numbersOf(first);
  switch (kind) {
    case 'day':
      return startingAt(kind, year, month, date + by);
    case 'week':
      return startingAt(kind, year, month, date + 7 * by);
    case 'month':
      return startingAt(kind, year, month + by, 1);
    case 'year':
      return startingAt(kind, year + by, 1, 1);
  }
}

/**
 * The day that was as far into the period before as this one is into its own: as many days into a
 * week, or the same date in a month or year. A month too short for that date is taken to its end.
 */
export function samePointBefore({ kind }: Period, day: Day): Day {
  const [year, month, date] = numbersOf(day);
  const within = (ofYear: number, ofMonth: number) => {
    const [same, end] = [dayAt(ofYear, ofMonth, date), dayAt(ofYear, ofMonth + 1, 0)];
    return same < end ? same : end;
  };
  switch (kind) {
    case 'day':
      return dayAt(year, month, date - 1);
    case 'week':
      return dayAt(year, month, date - 7);
    case 'month':
      return within(year, month - 1);
    case 'year':
      return within(year - 1, month);
  }
}

export const isIn = ({ first, last }: Pick<Period, 'first' | 'last'>, day: Day) => first <= day && day <= last;

export function daysOf({ first, last }: Pick<Period, 'first' | 'last'>): Day[] {
  const [year, month, date] = numbersOf(first);
  return Array.from({ length: daysBetween(first, last) + 1 }, (_, index) => dayAt(year, month, date + index));
}

/** What a chart of the period has a place for: the months of a year, or else the days. */
export function partsOf(period: Period): Period[] {
  if (period.kind !== 'year') return daysOf(period).map((day) => ({ kind: 'day', first: day, last: day }));
  const [year] = numbersOf(period.first);
  return Array.from({ length: 12 }, (_, index) => startingAt('month', year, index + 1, 1));
}

/** How many periods of its kind ago it was: 0 for the one that this day is in. */
export function periodsAgo({ kind, first }: Period, today: Day): number {
  const [[year, month], [thisYear, thisMonth]] = [numbersOf(first), numbersOf(today)];
  switch (kind) {
    case 'day':
      return daysBetween(first, today);
    case 'week':
      return Math.floor(daysBetween(first, today) / 7);
    case 'month':
      return (thisYear - year) * 12 + thisMonth - month;
    case 'year':
      return thisYear - year;
  }
}

const numbersOf = (day: Day) => day.split('-').map(Number);

/** Months and dates past either end run on into the next or last ones. In UTC, where every day has 24 hours. */
const dayAt = (year: number, month: number, date: number): Day =>
  new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);

const daysBetween = (from: Day, to: Day) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

function startingAt(kind: PeriodKind, year: number, month: number, date: number): Period {
  const last = {
    day: () => dayAt(year, month, date),
    week: () => dayAt(year, month, date + 6),
    month: () => dayAt(year, month + 1, 0),
    year: () => dayAt(year, 12, 31),
  }[kind]();
  return { kind, first: dayAt(year, month, date), last };
}
