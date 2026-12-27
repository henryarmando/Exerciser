import type { SavedDataStore } from '../data/SavedDataContext';
import type { LockedNotification, Phone, RunningWhileLocked, SoundName } from '../phone/Phone';
import type { Day } from '../plan/day';
import { startCountdown } from './countdown';
import {
  advance, begin, completeSet, isInProgress, partEndsAt, pause, resume,
  type Change, type Ended, type SessionInProgress, type SessionItem,
} from './session';
import { steadyClock } from './steadyClock';
import { nameOf, progressOf } from './words';

/** The Rest and the starting countdown end with the beeps alone. The three sounds keep one meaning each. */
const sounds: Record<Ended, SoundName | null> = {
  timer: null,
  exercise: 'exerciseComplete',
  workout: 'workoutComplete',
};

export type SessionRunner = ReturnType<typeof createSessionRunner>;

/**
 * Carries out a Session on the phone: its timers, sounds, notification and saving. It belongs
 * to the app rather than to a screen, so it goes on whatever is on show, or with the phone locked.
 */
export function createSessionRunner(phone: Phone, saved: SavedDataStore) {
  let session: SessionInProgress | null = null;
  let clock = steadyClock(phone.clock);
  let isStarting = false;
  let running: RunningWhileLocked | null = null;
  let stopCountdown = () => {};
  let allowScreenOff = () => {};
  const listeners = new Set<() => void>();

  const now = () => clock.now().getTime();

  /** Everything the Session does goes through here, after catching up with any timer that has ended. */
  function change(transition: (current: SessionInProgress) => Change) {
    if (!session) return;
    const caughtUp = advance(session, now());
    if (caughtUp.ended) phone.vibration.vibrate(); // Only for timers: whoever taps a button knows
    const changed = isInProgress(caughtUp.session) ? transition(caughtUp.session) : caughtUp;
    const sound = sounds[changed.ended ?? caughtUp.ended ?? 'timer'];
    if (sound) phone.sound.play(sound);
    if (isInProgress(changed.session)) {
      carryOnWith(changed.session);
    } else {
      stop();
      const { day } = changed.session;
      saved.save({ sessions: { ...saved.current().sessions, [day]: changed.session }, sessionInProgress: null });
    }
    listeners.forEach((listener) => listener());
  }

  function carryOnWith(changed: SessionInProgress) {
    session = changed;
    stopCountdown();
    const endsAt = partEndsAt(changed);
    stopCountdown =
      endsAt === null
        ? () => {}
        : startCountdown(
            { clock, sound: phone.sound },
            {
              endsAt: new Date(endsAt),
              // So that what is on screen changes with the beep
              onBeep: () => listeners.forEach((listener) => listener()),
              onEnd: () => change((current) => ({ session: current, ended: null })),
            },
          );
    running?.update(notificationFor(changed));
    saved.save({ sessionInProgress: changed });
  }

  function notificationFor(current: SessionInProgress): LockedNotification {
    const { part, partStartedAt, pausedAt } = current;
    const name = nameOf(current, part);
    const endsAt = partEndsAt(current);
    const text = progressOf(current);
    if (pausedAt !== null) return { title: `${name}, paused`, text, clock: null };
    return {
      title: name,
      text,
      clock:
        endsAt === null
          ? { since: clock.byPhone(new Date(partStartedAt)) }
          : { endsAt: clock.byPhone(new Date(endsAt)) },
    };
  }

  function stop() {
    stopCountdown();
    allowScreenOff();
    running?.stop();
    session = null;
    running = null;
  }

  return {
    /** The Session in progress. The same object until it changes. */
    current: () => session,
    /** Also calls back at each beep. */
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** The time by the Session's own clock, in milliseconds. */
    now,
    /** Says whether it started. It doesn't if there is one already. Call it while the app is on screen. */
    async start(day: Day, items: SessionItem[]) {
      if (session || isStarting) return false;
      isStarting = true;
      try {
        await phone.whileLocked.requestNotificationAccess();
        clock = steadyClock(phone.clock);
        const started = begin(day, items, now());
        try {
          running = phone.whileLocked.start({ ...notificationFor(started), usesLocation: false });
        } catch {
          return false; // The phone was locked while Android asked about notifications
        }
        allowScreenOff = phone.screen.keepOn();
        carryOnWith(started);
        listeners.forEach((listener) => listener());
        return true;
      } finally {
        isStarting = false;
      }
    },
    completeSet: () => change((current) => completeSet(current, now())),
    pause: () => change((current) => ({ session: pause(current, now()), ended: null })),
    resume: () => change((current) => ({ session: resume(current, now()), ended: null })),
    /** The app is closing. What was saved stays. */
    close: stop,
  };
}
