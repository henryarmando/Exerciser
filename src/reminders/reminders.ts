import type { SavedData } from '../data/savedData';
import type { Reminder } from '../phone/Phone';
import { dayAfter, dayOf, type Day } from '../plan/day';
import { timeInWords } from '../plan/timeOfDay';
import { workoutOn } from '../plan/usePlan';
import { hasResults } from '../session/session';
import { streakAtRiskOn } from '../streak/streak';
import { streakHistoryOf } from '../streak/useStreak';

/** Enough for a Workout that Repeats monthly to be remembered by someone who opens the app only for it. */
const DAYS_AHEAD = 90;

/** How long after a Session last got somewhere without finishing an Exercise it seems abandoned, in milliseconds. */
const SEEMS_ABANDONED = 60 * 60 * 1000;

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
  const time = isToDo(day, data) ? workoutOn(data, day)?.time : null;
  const workoutAt = time ? `${day}T${time}` : null;
  const eveningAt = reminders.evening ? eveningOf(day, data) : null;
  const streak = eveningAt ? streakAtRiskOn(day, streakHistoryOf(data)) : 0;
  const length = `${streak} ${streak === 1 ? 'workout day' : 'workout days'}`;

  const all: Reminder[] = [];
  // Two at the same moment would be one too many
  const isBoth = reminders.workout && streak > 0 && workoutAt === eveningAt;
  if (reminders.workout && workoutAt) {
    all.push({
      id: `workout ${workoutAt}`,
      at: workoutAt,
      title: 'Time for your workout',
      text: isBoth
        ? `Finish one exercise today to keep your streak of ${length}.`
        : "It's ready when you are.",
    });
  }
  if (eveningAt && streak > 0 && !isBoth) {
    all.push({
      id: `evening ${eveningAt}`,
      at: eveningAt,
      title: 'Keep your streak going',
      text:
        time && workoutAt! > eveningAt
          ? `You're at ${length}. Your workout at ${timeInWords(time)} can keep it going.`
          : `You're at ${length}. Finish one exercise today to keep it going.`,
    });
  }
  return all;
}

/** Not once something of it was done, as in Today, and not while the user is at it. */
function isToDo(day: Day, { sessions, sessionInProgress }: SavedData) {
  const session = sessions[day];
  return sessionInProgress?.day !== day && !(session && hasResults(session));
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
  const from = `${dayOf(abandoned)}T${abandoned.toTimeString().slice(0, 5)}`;
  return from > evening ? from : evening;
}
