/** A calendar day in the phone's local time, as 'YYYY-MM-DD', so days sort and compare as text. */
export type Day = string;

/** A calendar month, as 'YYYY-MM'. */
export type Month = string;

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const two = (number: number) => String(number).padStart(2, '0');

export function dayOf(date: Date): Day {
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export const monthOf = (day: Day): Month => day.slice(0, 7);

/** `by` months later, or earlier if negative. */
export function monthAfter(month: Month, by: number): Month {
  const [year, number] = month.split('-').map(Number);
  const months = year * 12 + number - 1 + by;
  return `${Math.floor(months / 12)}-${two((months % 12) + 1)}`;
}

/** A day's number in the month. */
export const dateOf = (day: Day) => Number(day.slice(8));

/** Numbered as in `Date.getDay()`: Sunday is 0. Worked out in UTC, where every day has 24 hours. */
export const weekdayOf = (day: Day) => new Date(`${day}T00:00Z`).getUTCDay();

/** The month in weeks of seven, with null for the places before its first day and after its last. */
export function weeksOf(month: Month, weekStart: number): (Day | null)[][] {
  const count = lastDateOf(month);
  const before = (weekdayOf(`${month}-01`) - weekStart + 7) % 7;
  return Array.from({ length: Math.ceil((before + count) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const date = week * 7 + column - before + 1;
      return date >= 1 && date <= count ? `${month}-${two(date)}` : null;
    }),
  );
}

/** "December 2026" */
export const monthInWords = (month: Month) => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

/** "24 December" */
export const dateInWords = (day: Day) => `${dateOf(day)} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;

/** "Thursday 24 December" */
export const dayInWords = (day: Day) => `${WEEKDAYS[weekdayOf(day)]} ${dateInWords(day)}`;

/** "Thursday 24 December 2026" */
export const dayAndYearInWords = (day: Day) => `${dayInWords(day)} ${day.slice(0, 4)}`;

/** By the calendar and not by 24 hours, because days are longer or shorter when clocks change. */
export function dayBefore(day: Day): Day {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}

export function dayAfter(day: Day): Day {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

/** The number of the month's last day. */
export function lastDateOf(month: Month) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate(); // The day before the next month
}

/** How many calendar days `later` comes after `day`. */
export const daysBetween = (day: Day, later: Day) =>
  Math.round((Date.parse(`${later}T00:00Z`) - Date.parse(`${day}T00:00Z`)) / 86_400_000); // In UTC, as in `weekdayOf`
