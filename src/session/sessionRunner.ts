import type { SavedDataStore } from '../data/SavedDataContext';
import type { LockedNotification, Phone, RunningWhileLocked, SoundName } from '../phone/Phone';
import { dayOf, type Day } from '../plan/day';
import { startCountdown } from './countdown';
import {
  addToRest, advance, begin, completeSet, correct, endEarly, interrupted, isInProgress, partEndsAt, pause, reorder, resume, skip, withSession,
  type Change, type Correction, type Ended, type Session, type SessionInProgress, type SessionItem,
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
/** Nobody says when the app is about to be closed, so while a Session runs it is saved this often. */
const SAVE_EVERY = 10_000;

export type SessionRunner = ReturnType<typeof createSessionRunner>;

/**
 * Carries out a Session on the phone: its timers, sounds, notification and saving. It belongs
 * to the app rather than to a screen, so it goes on whatever is on show, or with the phone locked.
 */
export function createSessionRunner(phone: Phone, saved: SavedDataStore) {
  let session: SessionInProgress | null = null;
  const { sessionInProgress } = saved.current();
  /** The one the app was closed on, until the user carries on with it or it ends. */
  let waiting = sessionInProgress && interrupted(sessionInProgress);
  let clock = steadyClock(phone.clock);
  let isStarting = false;
  let running: RunningWhileLocked | null = null;
  let stopCountdown = () => {};
  let countingTo: number | null = null;
  let cancelNextSave = () => {};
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
      record(changed.session);
    }
    listeners.forEach((listener) => listener());
  }

  const record = (over: Session) =>
    saved.save({ sessions: withSession(saved.current().sessions, over), sessionInProgress: null });

  function carryOnWith(changed: SessionInProgress) {
    if (changed !== session) running?.update(notificationFor(changed));
    session = changed;
    countDownTo(partEndsAt(changed));
    saved.save({ sessionInProgress: { ...changed, savedAt: now() } });
    cancelNextSave();
    cancelNextSave =
      changed.pausedAt === null ? clock.wakeAt(new Date(now() + SAVE_EVERY), catchUp) : () => {};
  }

  /** Moves on if a timer has ended, and saves either way. */
  const catchUp = () => change((current) => ({ session: current, ended: null }));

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
              onEnd: catchUp,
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
    cancelNextSave();
    allowScreenOff();
    running?.stop();
    session = null;
    running = null;
  }

  /** Puts a Session on the phone. Says whether that worked. Call it while the app is on screen. */
  async function launch(prepare: () => SessionInProgress) {
    if (session || isStarting) return false;
    isStarting = true;
    try {
      await phone.whileLocked.requestNotificationAccess();
      clock = steadyClock(phone.clock);
      const launched = prepare();
      movedAt = tappedAt = now();
      try {
        running = phone.whileLocked.start({ ...notificationFor(launched), usesLocation: false });
      } catch {
        return false; // The phone was locked while Android asked about notifications
      }
      allowScreenOff = phone.screen.keepOn();
      waiting = null;
      carryOnWith(launched);
      listeners.forEach((listener) => listener());
      return true;
    } finally {
      isStarting = false;
    }
  }

  function endWaiting() {
    if (!waiting || isStarting) return;
    const { session: over } = endEarly(waiting, null, now());
    waiting = null;
    tappedAt = now();
    record(over as Session);
    listeners.forEach((listener) => listener());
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
    /** One the app was closed on, paused. The user has yet to say what to do with it. */
    waiting: () => waiting,
    /** Goes on with the one that is waiting, still paused. */
    carryOn: async () => waiting !== null && launch(() => waiting!),
    /** Ends the one that is waiting, as Ended Early, with everything that was done. */
    endWaiting,
    /** The same, once the day it started is over. One that isn't waiting may go on past midnight. */
    endWaitingFromEarlierDay() {
      if (waiting && dayOf(phone.clock.now()) > waiting.day) endWaiting();
    },
    /** Says whether it started. It doesn't if there is one already. */
    start: async (day: Day, items: SessionItem[]) => waiting === null && launch(() => begin(day, items, now())),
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
