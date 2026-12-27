import type { SavedData } from '../data/savedData';
import type { Reminder } from '../phone/Phone';
import { dayAfter, dayOf, type Day } from '../plan/day';
import { workoutOn } from '../plan/plan';
import { timeInWords, timeOf } from '../plan/timeOfDay';
import { hasResults, SEEMS_ABANDONED, sessionIn } from '../session/session';
import { streakAtRiskOn, streakHistoryOf, streakInWords } from '../streak/streak';

/** Enough for a Workout that Repeats monthly to be remembered by someone who opens the app only for it. */
const DAYS_AHEAD = 90;

/**
 * Every reminder from today on, if nothing changes and nothing more is done. That is exactly what is
 * true of the days on which the app isn't opened, because opening it is the only way to change it.
 *
 * They show on a locked phone, so they never say what the Exercises are.
 */
export function remindersFrom(today: Day, data: SavedData): Reminder[] {
  const reminders: Reminder[] = [];
  for (let day = today, count = 0; count < DAYS_AHEAD; day = dayAfter(day), count++) {
    reminders.push(...remindersOn(day, data));
  }
  return reminders;
}

function remindersOn(day: Day, data: SavedData): Reminder[] {
  const { reminders } = data.settings;
  // Two at the same moment would be one too many, here and below
  const times = [...new Set(data.plans.flatMap((plan, slot) => (isToDo(day, slot, data) ? (workoutOn(plan, day)?.time ?? []) : [])))].sort();
  const eveningAt = reminders.evening ? eveningOf(day, data) : null;
  const streak = eveningAt ? streakAtRiskOn(day, streakHistoryOf(data)) : 0;
  const length = streakInWords(streak);

  const all: Reminder[] = [];
  const isBoth = (workoutAt: string) => reminders.workout && streak > 0 && workoutAt === eveningAt;
  const atTimes = times.map((time) => ({ time, workoutAt: `${day}T${time}` }));
  for (const { workoutAt } of reminders.workout ? atTimes : []) {
    all.push({
      id: `workout ${workoutAt}`,
      at: workoutAt,
      title: 'Time for your workout',
      text: isBoth(workoutAt)
        ? `Finish one exercise today to keep your streak of ${length}.`
        : "It's ready when you are.",
    });
  }
  if (eveningAt && streak > 0 && !atTimes.some(({ workoutAt }) => isBoth(workoutAt))) {
    const later = atTimes.find(({ workoutAt }) => workoutAt > eveningAt);
    all.push({
      id: `evening ${eveningAt}`,
      at: eveningAt,
      title: 'Keep your streak going',
      text:
        later
          ? `You're at ${length}. Your workout at ${timeInWords(later.time)} can keep it going.`
          : `You're at ${length}. Finish one exercise today to keep it going.`,
    });
  }
  return all;
}

/** Not once something of it was done, as in Today, and not while the user is at it. */
function isToDo(day: Day, slot: number, { sessions, sessionInProgress }: SavedData) {
  const session = sessionIn(sessions, day, slot);
  const isUnderWay = sessionInProgress?.day === day && sessionInProgress.slot === slot;
  return !isUnderWay && !(session && hasResults(session));
}

/**
 * When to warn of losing the Streak. Someone in the middle of a Session isn't disturbed, but the app
 * may have been closed on it, and then nothing would say so. So the warning waits until it seems abandoned.
 */
function eveningOf(day: Day, { settings, sessionInProgress }: SavedData): string | null {
  const evening = `${day}T${settings.reminders.eveningTime}`;
  if (sessionInProgress?.day !== day) return evening;
  const abandoned = new Date(sessionInProgress.partStartedAt + SEEMS_ABANDONED);
  if (dayOf(abandoned) > day) return null; // Too late to do anything about it
  const from = `${dayOf(abandoned)}T${timeOf(abandoned)}`;
  return from > evening ? from : evening;
}
