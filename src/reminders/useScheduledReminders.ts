import { useEffect } from 'react';

import { useSavedDataStore } from '../data/SavedDataContext';
import type { SavedData } from '../data/savedData';
import { usePhone } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { remindersFrom } from './reminders';

/** Keeps the reminders the phone holds in step with everything they depend on, for as long as the app runs. */
export function useScheduledReminders() {
  const { clock, reminders } = usePhone();
  const saved = useSavedDataStore();
  useEffect(() => {
    let basedOn: unknown[] | null = null;
    let sent: string | null = null; // Sent at least once after opening, in case the phone lost them

    function bringUpToDate() {
      const today = dayOf(clock.now());
      const data = saved.current();
      const basis = [today, ...dependsOn(data)];
      if (basedOn && basis.every((each, index) => each === basedOn![index])) return;
      basedOn = basis;
      const all = remindersFrom(today, data);
      const text = JSON.stringify(all);
      if (text === sent) return;
      sent = text;
      reminders.replaceAll(all);
    }

    bringUpToDate();
    const stops = [saved.onChange(bringUpToDate), clock.onTick(bringUpToDate)];
    return () => stops.forEach((stop) => stop());
  }, [clock, reminders, saved]);
}

/** A Session is saved every few seconds, which mostly changes nothing here. */
const dependsOn = ({ workouts, repeatingItems, usualTimes, settings, sessions, sessionInProgress }: SavedData) => [
  workouts, repeatingItems, usualTimes, settings, sessions,
  sessionInProgress?.day, sessionInProgress?.items, sessionInProgress?.partStartedAt,
];
