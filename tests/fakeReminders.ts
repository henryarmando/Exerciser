import type { Reminder } from '../src/phone/Phone';

type Held = Reminder & { state: 'waiting' | 'shown' | 'past' };

/**
 * What the phone does with reminders, with the app open or not. It follows the same rules as
 * Reminders.kt, so change both together.
 */
export function fakeReminders(now: () => number, isAllowed: () => boolean) {
  let held: Held[] = [];
  let onShow: Reminder[] = [];
  const arrived: string[] = [];
  let timesReplaced = 0;

  const local = (time: number) => {
    const date = new Date(time);
    const two = (number: number) => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${date.toTimeString().slice(0, 8)}`;
  };
  const isToday = ({ at }: Reminder) => at.slice(0, 10) === local(now()).slice(0, 10);
  const timeOf = ({ at }: Reminder) => new Date(at).getTime();

  /** When an alarm goes off, and after a restart, an update of the app, or a change of clock or time zone. */
  function settle() {
    onShow = onShow.filter(isToday);
    held = held.map((reminder) => {
      if (reminder.state === 'shown') return reminder;
      if (timeOf(reminder) > now()) return { ...reminder, state: 'waiting' };
      if (reminder.state !== 'waiting' || !isToday(reminder)) return reminder;
      if (isAllowed()) {
        arrived.push(`${local(now())} ${reminder.title}. ${reminder.text}`);
        onShow.push(reminder);
      }
      return { ...reminder, state: 'shown' };
    });
  }

  return {
    replaceAll(reminders: Reminder[]) {
      timesReplaced++;
      onShow = onShow.filter(({ id }) => reminders.some((reminder) => reminder.id === id));
      held = reminders.map((reminder) => {
        const known = held.find(({ id }) => id === reminder.id);
        return { ...reminder, state: known?.state ?? (timeOf(reminder) > now() ? 'waiting' : 'past') };
      });
      settle();
    },
    settle,
    /** When the next alarm goes off. */
    next: () => Math.min(...held.filter(({ state }) => state === 'waiting').map(timeOf).filter((time) => time > now())),
    clearOnShow: () => void (onShow = []),
    onShow: () => onShow.filter(isToday).map(({ title }) => title),
    arrived,
    timesReplaced: () => timesReplaced,
  };
}
