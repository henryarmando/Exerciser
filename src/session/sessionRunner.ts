import type { SavedDataStore } from '../data/SavedDataContext';
import type { LockedNotification, Phone, RunningWhileLocked, SoundName } from '../phone/Phone';
import type { Day } from '../plan/day';
import { startCountdown } from './countdown';
import {
  addToRest, advance, begin, completeSet, correct, endEarly, isInProgress, partEndsAt, pause, reorder, resume, skip,
  type Change, type Correction, type Ended, type SessionInProgress, type SessionItem,
} from './session';
import { steadyClock } from './steadyClock';
import { nameOf, progressOf } from './words';

/** The Rest and the starting countdown end with the beeps alone. The three sounds keep one meaning each. */
const sounds: Record<Ended, SoundName | null> = {
  timer: null,
  exercise: 'exerciseComplete',
  workout: 'workoutComplete',
};

const DOUBLE_TAP = 700; // In milliseconds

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
  let countingTo: number | null = null;
  /** When it last went on to another part or its end, and when the user last changed what the buttons do. */
  let movedAt = -Infinity;
  let tappedAt = -Infinity;
  let allowScreenOff = () => {};
  const listeners = new Set<() => void>();

  const now = () => clock.now().getTime();

  /** Everything the Session does goes through here, after catching up with any timer that has ended. */
  function change(transition: (current: SessionInProgress) => Change) {
    if (!session) return;
    const caughtUp = advance(session, now());
    const before = session.part;
    const changed = isInProgress(caughtUp.session) ? transition(caughtUp.session) : caughtUp;
    // Whoever taps a button knows, so only for timers, and to celebrate the end
    if (caughtUp.ended || changed.ended === 'workout') phone.vibration.vibrate();
    const sound = sounds[changed.ended ?? caughtUp.ended ?? 'timer'];
    if (sound) phone.sound.play(sound);
    if (!isInProgress(changed.session) || changed.session.part !== before) movedAt = now();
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
    countDownTo(partEndsAt(changed));
    running?.update(notificationFor(changed));
    saved.save({ sessionInProgress: changed });
  }

  function countDownTo(endsAt: number | null) {
    if (endsAt === countingTo) return; // Starting again could lose a beep that is just due
    stopCountdown();
    countingTo = endsAt;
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
    countDownTo(null);
    allowScreenOff();
    running?.stop();
    session = null;
    running = null;
  }

  /** A change of the Session on screen, unless a timer has moved it on since: then the user meant something else. */
  function changeSeen(seen: SessionInProgress, transition: (current: SessionInProgress) => Change) {
    change((current) => (current === seen ? transition(current) : { session: current, ended: null }));
    tappedAt = now();
  }

  const adjust = (transition: (current: SessionInProgress) => SessionInProgress) =>
    change((current) => ({ session: transition(current), ended: null }));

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
        movedAt = tappedAt = now();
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
    completeSet: (seen: SessionInProgress) => changeSeen(seen, (current) => completeSet(current, now())),
    skip: (seen: SessionInProgress) => changeSeen(seen, (current) => skip(current, now())),
    addToRest: () => adjust(addToRest),
    pause() {
      adjust((current) => pause(current, now()));
      tappedAt = now();
    },
    resume() {
      adjust((current) => resume(current, now()));
      tappedAt = now();
    },
    /** For a button that a tap may just have put under the user's finger. Leaves out the second of a double tap. */
    unlessDoubleTap: (action: () => void) => () => {
      if (now() - tappedAt >= DOUBLE_TAP) action();
    },
    /** The same, but also leaves out a tap meant for something a timer has just ended. */
    unlessJustMoved: (action: () => void) => () => {
      if (now() - Math.max(tappedAt, movedAt) >= DOUBLE_TAP) action();
    },
    reorder: (ids: number[]) => adjust((current) => reorder(current, ids)),
    endEarly: (reason: string | null) => change((current) => endEarly(current, reason, now())),
    /** Corrects a Result of the Session started on this day, whether or not it is over. */
    correct(day: Day, itemId: number, correction: Correction) {
      adjust((current) => (current.day === day ? correct(current, itemId, correction) : current));
      if (session?.day === day) return;
      const { sessions } = saved.current();
      saved.save({ sessions: { ...sessions, [day]: correct(sessions[day], itemId, correction) } });
    },
    /** The app is closing. What was saved stays. */
    close: stop,
  };
}
