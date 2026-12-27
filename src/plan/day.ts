/** A calendar day in the phone's local time, as 'YYYY-MM-DD', so days sort and compare as text. */
export type Day = string;

export function dayOf(date: Date): Day {
  const two = (number: number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
