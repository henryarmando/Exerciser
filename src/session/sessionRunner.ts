import { amountsIn } from '../amounts/amounts';
import type { SavedDataStore } from '../data/SavedDataContext';
import type { LockedNotification, Phone, RunningWhileLocked, SoundName } from '../phone/Phone';
import { dayAfter, dayOf, type Day } from '../plan/day';
import { startCountdown } from './countdown';
import { startRunMeter, type Measured, type RunMeter, type Signal } from './runMeter';
import {
  addToRest, advance, asInterrupted, begin, completeSet, correct, endAbandoned, endCutOff, endEarly, finishAtTarget, isInProgress,
  isRunNext, needsGps, partEndsAt, pause, putSession, ready, reorder, resume, runUnderWay, SEEMS_ABANDONED, sessionIn, skip, withSession,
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
  let interrupted = sessionInProgress && asInterrupted(sessionInProgress);
  let clock = steadyClock(phone.clock);
  let isStarting = false;
  let running: RunningWhileLocked | null = null;
  let stopCountdown = () => {};
  let countingTo: number | null = null;
  let cancelNextWake = () => {};
  /** When it last went on to another part or its end, and when the user last changed what the buttons do. */
  let movedAt = -Infinity;
  let tappedAt = -Infinity;
  /** When the user last did anything with it. */
  let touchedAt = -Infinity;
  let allowScreenOff = () => {};
  let canMeasure = false;
  /** There only during a run and the part right before it, so location is never read at any other time. */
  let meter: RunMeter | null = null;
  const listeners = new Set<() => void>();

  const now = () => clock.now().getTime();

  /** Everything the Session does goes through here, after catching up with any timer that has ended. */
  function change(transition: (current: SessionInProgress) => Change, isByUser = false) {
    if (!session) return;
    const caughtUp = advance(withMeasured(session), now(), canMeasure);
    if (isInProgress(caughtUp.session) && now() >= abandonedFrom(caughtUp.session)) {
      finish(endAbandoned(caughtUp.session, activeAt(caughtUp.session)).session as Session);
      return;
    }
    if (isByUser) touchedAt = now();
    const before = session.part;
    const changed = isInProgress(caughtUp.session) ? transition(caughtUp.session) : caughtUp;
    // Whoever taps a button knows, so only for timers, and to celebrate the end
    if (caughtUp.ended || changed.ended === 'workout') phone.vibration.vibrate();
    const sound = sounds[changed.ended ?? caughtUp.ended ?? 'timer'];
    if (sound) phone.sound.play(sound);
    if (!isInProgress(changed.session) || changed.session.part !== before) movedAt = now();
    if (isInProgress(changed.session)) {
      carryOnWith(changed.session);
      listeners.forEach((listener) => listener());
    } else {
      finish(changed.session);
    }
  }

  function finish(over: Session) {
    stop();
    record(over);
    listeners.forEach((listener) => listener());
  }

  /** When something last happened: a tap, a timer that ended or still runs, or distance covered. */
  const activeAt = (current: SessionInProgress) =>
    partEndsAt(current) !== null ? now() : Math.max(touchedAt, current.partStartedAt, meter?.movedAt() ?? -Infinity);

  /** From when on it counts as abandoned, if nothing more happens. Never before its own day is over. */
  function abandonedFrom(current: SessionInProgress) {
    const dayIsOver = clock.fromPhone(new Date(`${dayAfter(current.day)}T00:00`)).getTime();
    return Math.max(dayIsOver, activeAt(current) + SEEMS_ABANDONED);
  }

  const record = (over: Session) =>
    saved.save({ sessions: withSession(saved.current().sessions, over), sessionInProgress: null });

  /** The same Session if nothing new was measured. */
  function withMeasured(current: SessionInProgress, measured: Measured | null = meter?.measured() ?? null) {
    const { covered, hadPoorSignal } = current;
    if (!measured || (measured.covered === covered && measured.hadPoorSignal === hadPoorSignal)) return current;
    return { ...current, ...measured };
  }

  function carryOnWith(updated: SessionInProgress) {
    const changed = measuring(updated);
    if (changed !== session) running?.update(notificationFor(changed));
    session = changed;
    countDownTo(partEndsAt(changed));
    saved.save({ sessionInProgress: { ...changed, savedAt: now(), activeAt: activeAt(changed) } });
    cancelNextWake();
    const wakeAt = changed.pausedAt === null ? now() + SAVE_EVERY : abandonedFrom(changed);
    cancelNextWake = clock.wakeAt(new Date(wakeAt), catchUp);
  }

  /** Starts or stops GPS if this calls for it. */
  function measuring(changed: SessionInProgress) {
    const isSameSet =
      session?.part.kind === 'exercise' && changed.part.kind === 'exercise' &&
      session.part.item === changed.part.item && session.part.set === changed.part.set;
    const run = runUnderWay(changed);
    const updated = isSameSet ? withMeasured(changed) : changed;
    const isMeasuring = isSameSet && meter !== null;
    if (canMeasure && (run || isRunNext(changed))) {
      meter ??= startRunMeter(phone, clock, onReading);
      canMeasure = meter !== null;
      if (!run) meter?.endRun();
      else if (!isMeasuring) meter?.startRun(isSameSet ? now() : changed.partStartedAt, updated);
    } else {
      meter?.stop();
      meter = null;
    }
    // Access was given at first, and later refused
    const isPartlyMeasured = run && !meter && updated.covered > 0 && !updated.hadPoorSignal;
    return isPartlyMeasured ? { ...updated, hadPoorSignal: true } : updated;
  }

  function onReading() {
    if (session && finishAtTarget(withMeasured(session), now()).part !== session.part) {
      change((current) => ({ session: finishAtTarget(current, now()), ended: null }));
    } else {
      listeners.forEach((listener) => listener());
    }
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
    const text = textFor(current);
    if (pausedAt !== null) return { title: `${name}, paused`, text, clock: null };
    if (part.kind === 'held') return { title: name, text, clock: null };
    return {
      title: name,
      text,
      clock:
        endsAt === null
          ? { since: clock.byPhone(new Date(partStartedAt)) }
          : { endsAt: clock.byPhone(new Date(endsAt)) },
    };
  }

  /** Also how far a run is, for whoever looks at the locked phone. */
  function textFor(current: SessionInProgress) {
    if (!meter || !runUnderWay(current)) return progressOf(current);
    const { distanceSoFar } = amountsIn(saved.current().settings.units);
    return `${distanceSoFar(current.covered)} so far`;
  }

  function stop() {
    meter?.stop();
    meter = null;
    countDownTo(null);
    cancelNextWake();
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
      // Android has to know from the start whether a Session will use location
      canMeasure = needsGps(prepare()) && (await phone.location.requestAccess());
      await phone.notifications.requestAccess();
      clock = steadyClock(phone.clock);
      try {
        running = phone.whileLocked.start({ ...notificationFor(prepare()), usesLocation: canMeasure });
      } catch {
        return false; // The phone was locked while Android asked about notifications
      }
      allowScreenOff = phone.screen.keepOn();
      // Only now, because all that can take a while the first time, and the first beep is due at once
      const launched = prepare();
      movedAt = tappedAt = touchedAt = now();
      interrupted = null;
      carryOnWith(launched);
      listeners.forEach((listener) => listener());
      return true;
    } finally {
      isStarting = false;
    }
  }

  function recordInterrupted({ session: over }: Change) {
    if (isStarting) return;
    interrupted = null;
    tappedAt = now();
    record(over as Session);
    listeners.forEach((listener) => listener());
  }

  /** A change of the Session on screen, unless a timer has moved it on since: then the user meant something else. */
  function changeSeen(seen: SessionInProgress, transition: (current: SessionInProgress) => Change) {
    change((current) => (current.part === seen.part ? transition(current) : { session: current, ended: null }), true);
    tappedAt = now();
  }

  const adjust = (transition: (current: SessionInProgress) => SessionInProgress) =>
    change((current) => ({ session: transition(current), ended: null }), true);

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
    /** How the run going on is being measured. This changes far more often than `current`. */
    run: (): { covered: number; signal: Signal } => ({
      covered: meter?.measured()?.covered ?? session?.covered ?? 0,
      signal: canMeasure ? (meter?.signal() ?? 'good') : 'none',
    }),
    /** One the app was closed on, paused. The user has yet to say what to do with it. */
    interrupted: () => interrupted,
    /** Goes on with the interrupted one, still paused. */
    carryOn: async () => interrupted !== null && launch(() => interrupted!),
    /** Ends the interrupted one, as Ended Early, with everything that was done. */
    endInterrupted: () => interrupted && recordInterrupted(endEarly(interrupted, null, now())),
    /** The same, once the day it started is over. One going on may run past midnight, but not if nobody is at it. */
    endFromEarlierDay() {
      if (interrupted && dayOf(phone.clock.now()) > interrupted.day) recordInterrupted(endCutOff(sessionInProgress!));
      if (session && now() >= abandonedFrom(session)) catchUp();
    },
    /** Says whether it started. It doesn't if there is one already. */
    start: async (day: Day, slot: number, items: SessionItem[]) =>
      interrupted === null && launch(() => begin(day, slot, items, now())),
    completeSet: (seen: SessionInProgress) => changeSeen(seen, (current) => completeSet(current, now(), canMeasure)),
    skip: (seen: SessionInProgress) => changeSeen(seen, (current) => skip(current, now())),
    addToRest: () => adjust(addToRest),
    ready: (seen: SessionInProgress) => changeSeen(seen, (current) => ready(current, now())),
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
    /** Corrects a Result of the Session of one of this day's Workouts, whether or not it is over. */
    correct(day: Day, slot: number, itemId: number, correction: Correction) {
      const isIt = (each: Pick<Session, 'day' | 'slot'> | null) => each?.day === day && each.slot === slot;
      adjust((current) => (isIt(current) ? correct(current, itemId, correction) : current));
      if (isIt(session)) return;
      const { sessions } = saved.current();
      saved.save({ sessions: putSession(sessions, correct(sessionIn(sessions, day, slot)!, itemId, correction)) });
    },
    /** The app is closing. What was saved stays. */
    close: stop,
  };
}
