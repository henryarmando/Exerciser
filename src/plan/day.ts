/** A calendar day in the phone's local time, as 'YYYY-MM-DD', so days sort and compare as text. */
export type Day = string;

export function dayOf(date: Date): Day {
  const two = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** By the calendar and not by 24 hours, because days are longer or shorter when clocks change. */
export function dayBefore(day: Day): Day {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date - 1)).toISOString().slice(0, 10);
}
