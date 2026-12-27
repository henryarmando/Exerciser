/** A time on the phone's clock, as 'HH:MM' from 00:00 to 23:59. */
export type TimeOfDay = string;

export const timeOf = (date: Date): TimeOfDay => date.toTimeString().slice(0, 5);

/** How it is typed: 7, 05, pm */
export interface TimeEntry {
  hour: string;
  minute: string;
  half: 'am' | 'pm';
}

export function entryFor(time: TimeOfDay): TimeEntry {
  const [hour, minute] = time.split(':');
  return { hour: String(Number(hour) % 12 || 12), minute, half: Number(hour) < 12 ? 'am' : 'pm' };
}

/** Null when there is no such time. Minutes may be left empty for a full hour. */
export function timeFrom({ hour, minute, half }: TimeEntry): TimeOfDay | null {
  const [hours, minutes] = [Number(hour), Number(minute)];
  if (hours < 1 || hours > 12 || minutes > 59) return null;
  const from0To23 = (hours % 12) + (half === 'pm' ? 12 : 0);
  return `${String(from0To23).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** "7:05 pm" */
export function timeInWords(time: TimeOfDay) {
  const { hour, minute, half } = entryFor(time);
  return `${hour}:${minute} ${half}`;
}
