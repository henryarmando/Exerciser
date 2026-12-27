import type { Amounts, Category } from '../exercises/exercise';
import type { Day } from '../plan/day';
import type { ExerciseItem, RestItem } from '../plan/workout';

/**
 * A Session, from its starting countdown to its end. Everything here is plain data that can
 * be stored at any moment, and plain functions that are told what time it is. All times are
 * in milliseconds since 1970, by a clock that ignores changes to the phone's time.
 *
 * Each part of a Session starts when the one before it was planned to end, not when the
 * phone got round to noticing. So however late the app is woken, nothing drifts.
 */

/** The record of what was done. It has its own copy of everything, so nothing later changes it. */
export interface Session {
  /** The day it started, even if it ran past midnight. */
  day: Day;
  /** Which of the day's Workouts it carried out, counted from 0. One that wasn't planned has a slot of its own. */
  slot: number;
  /** Null for a Hand-Logged Session, because nobody noted it. */
  startedAt: number | null;
  /** In seconds, without the time it was paused. */
  duration: number;
  /** Null if it was carried out to its last item, even if some were Skipped. */
  endedEarly: { reason: string | null } | null;
  /** Entered afterwards instead of carried out with the app. Only then can it be edited as a whole, or deleted. */
  handLogged: boolean;
  items: SessionItem[];
}

export type SessionItem = SessionExercise | SessionRest;

export interface SessionExercise extends ExerciseItem {
  name: string;
  category: Category;
  result: Result;
  /** Passed over without doing any of it. One left partway keeps its Sets and isn't Skipped. */
  skipped: boolean;
}

export interface SessionRest extends RestItem {
  skipped: boolean;
}

/** What was achieved. Everything in it was really done, so all of it counts towards totals. */
export interface Result {
  /** One for each Set done, each with whatever was measured, in seconds, metres or reps. Never zero. */
  sets: Amounts[];
  /** In kilograms. */
  weight: number | null;
  /**
   * The GPS signal was poor for a while, or GPS found no distance at all, so the distance may be off or
   * missing. Gone once the user corrects or confirms it.
   */
  mayBeOff?: true;
  /**
   * The last of the Sets is a run that stopped before its Target, because the user skipped the rest of it
   * or the Session ended. So the Exercise isn't finished. Gone once the user corrects it.
   */
  brokenOff?: true;
}

export interface SessionInProgress extends Omit<Session, 'duration' | 'endedEarly' | 'handLogged'> {
  startedAt: number;
  part: Part;
  partStartedAt: number;
  /** Null while it runs. */
  pausedAt: number | null;
  /** In milliseconds, over all pauses that have ended. */
  pausedFor: number;
  /** The metres GPS measured in the Set going on. */
  covered: number;
  /** Whether GPS had a poor signal for a while during that Set. */
  hadPoorSignal: boolean;
}

/** As it is stored. The app may be closed at any moment, and this is how far it is known to have got. */
export interface StoredSession extends SessionInProgress {
  savedAt: number;
  /** When something last happened in it. One stored by an earlier version doesn't say. */
  activeAt?: number;
}

export type Part =
  | { kind: 'countdown'; seconds: number }
  /**
   * Doing one Set. Without `seconds` it lasts until the user says it is done. A run gets them only
   * once it reaches its Target distance, for its final countdown.
   */
  | { kind: 'exercise'; item: number; set: number; seconds: number | null }
  /** A Rest from the Workout, or, when `item` is an Exercise, the pause after one of its Sets. */
  | { kind: 'rest'; item: number; set: number; seconds: number }
  /** After a run, until the user says they are back where they exercise. */
  | { kind: 'held'; item: number; set: number; seconds: null };

/** How many Sets were done to their end. */
export const setsFinished = ({ sets, brokenOff }: Result) => sets.length - (brokenOff ? 1 : 0);

/** Whether every Set of its Target was done, however much was achieved in each. */
export const isFinished = (item: SessionItem): item is SessionExercise =>
  item.kind === 'exercise' && setsFinished(item.result) >= item.target.sets;

/** Whether at least one Exercise was finished, which is what makes a day a Workout Day. */
export const hasFinishedExercise = ({ items }: Pick<Session, 'items'>) => items.some(isFinished);

/** Whether anything at all was done, if only one Set. */
export const hasResults = ({ items }: Pick<Session, 'items'>) =>
  items.some((item) => item.kind === 'exercise' && item.result.sets.length > 0);

/** Whether GPS was on but found no distance at all. It is never guessed, so only the user can say what it was. */
export const isDistanceMissing = ({ sets, mayBeOff }: Result) =>
  mayBeOff === true && sets.length > 0 && sets.every(({ distance }) => !distance);

const setsDone = ({ items }: Pick<Session, 'items'>) =>
  items.reduce((total, item) => total + (item.kind === 'exercise' ? item.result.sets.length : 0), 0);

type Sessions = Record<Day, Session[]>;

/** The Session of one of a day's Workouts, if there is one. */
export const sessionIn = (sessions: Sessions, day: Day, slot: number) =>
  sessions[day]?.find((session) => session.slot === slot);

/** Puts a Session in its slot, instead of one that is there. */
export function putSession(sessions: Sessions, session: Session): Sessions {
  const others = (sessions[session.day] ?? []).filter(({ slot }) => slot !== session.slot);
  return { ...sessions, [session.day]: [...others, session].sort((a, b) => a.slot - b.slot) };
}

export function withoutSession(sessions: Sessions, day: Day, slot: number): Sessions {
  const { [day]: ofDay = [], ...others } = sessions;
  const left = ofDay.filter((session) => session.slot !== slot);
  return left.length > 0 ? { ...others, [day]: left } : others;
}

/** Adds a Session to the others. If its slot already has one in which as much was done, that one stays. */
export function withSession(sessions: Sessions, session: Session): Sessions {
  const existing = sessionIn(sessions, session.day, session.slot);
  const isWorthMore = existing && hasResults(existing) && setsDone(existing) >= setsDone(session);
  return isWorthMore ? sessions : putSession(sessions, session);
}

/** What came to an end: only a timer, or also the last Set of an Exercise, or also the whole Workout. */
export type Ended = 'timer' | 'exercise' | 'workout';

export interface Change {
  session: SessionInProgress | Session;
  /** The latest thing that ended, if anything did. */
  ended: Ended | null;
}

const STARTING_COUNTDOWN = 3;
const FINAL_COUNTDOWN = 3;
const MORE_REST = 15;
/** With nothing happening for this long, a Session seems abandoned. In milliseconds. */
export const SEEMS_ABANDONED = 60 * 60 * 1000;

export const isInProgress = (session: SessionInProgress | Session): session is SessionInProgress =>
  'part' in session;

export function begin(day: Day, slot: number, items: SessionItem[], now: number): SessionInProgress {
  return {
    day,
    slot,
    startedAt: now,
    items,
    part: { kind: 'countdown', seconds: STARTING_COUNTDOWN },
    partStartedAt: now,
    pausedAt: null,
    pausedFor: 0,
    covered: 0,
    hadPoorSignal: false,
  };
}

/** The run going on now, if GPS should be measuring it at this moment. */
export function runUnderWay({ items, part, pausedAt }: SessionInProgress): SessionExercise | null {
  if (part.kind !== 'exercise' || pausedAt !== null) return null;
  const item = items[part.item];
  return item.kind === 'exercise' && item.gps ? item : null;
}

/** Whether a run comes right after what is going on now, so that GPS should be finding out where the user is. */
export function isRunNext(session: SessionInProgress) {
  const next = session.pausedAt === null ? partAfter(session, session.part) : null;
  const item = next?.kind === 'exercise' ? session.items[next.item] : null;
  return item?.kind === 'exercise' && item.gps;
}

/** Whether GPS will still be wanted. */
export const needsGps = ({ items, part }: SessionInProgress) =>
  items.slice(part.kind === 'countdown' ? 0 : part.kind === 'held' ? part.item + 1 : part.item).some((item) => item.kind === 'exercise' && item.gps);

/** Counts down to the end of a run that has reached its Target distance. Distance goes on adding up meanwhile. */
export function finishAtTarget(session: SessionInProgress, now: number): SessionInProgress {
  const { part, partStartedAt, covered } = session;
  const run = runUnderWay(session);
  if (part.kind !== 'exercise' || part.seconds !== null || run?.target.type !== 'distance') return session;
  if (covered < run.target.amount) return session;
  return { ...session, part: { ...part, seconds: (now - partStartedAt) / 1000 + FINAL_COUNTDOWN } };
}

/** The user is back where they exercise, so what follows the run can start. */
export function ready(session: SessionInProgress, now: number): Change {
  const { items, part, pausedAt } = session;
  if (part.kind !== 'held' || pausedAt !== null) return { session, ended: null };
  return moveOn(session, items, partAfter(session, part), now);
}

/**
 * Moves through every timer that has ended by now, each at the time it was planned to end. This and
 * `completeSet` have to know whether GPS is on, because a run that nothing measures is taken to reach its Target.
 */
export function advance(session: SessionInProgress, now: number, isGpsOn: boolean): Change {
  let change: Change = { session, ended: null };
  while (isInProgress(change.session)) {
    const endsAt = partEndsAt(change.session);
    if (endsAt === null || endsAt > now) break;
    change = endPart(change.session, endsAt, isGpsOn);
  }
  return change;
}

/** The user finished a Set that has no timer. At any other moment, this does nothing. */
export function completeSet(session: SessionInProgress, now: number, isGpsOn: boolean): Change {
  const { part, pausedAt } = session;
  if (part.kind !== 'exercise' || part.seconds !== null || pausedAt !== null) return { session, ended: null };
  return endPart(session, now, isGpsOn);
}

/**
 * Passes over the item, or only over the pause between two Sets. An Exercise of which nothing was
 * done takes the Rest after it along, because there is nothing to rest from. A run that got somewhere
 * keeps that, and what follows it is held, as after any other run.
 */
export function skip(session: SessionInProgress, now: number): Change {
  const { items, part } = session;
  if (part.kind === 'countdown') return { session, ended: null };
  const item = items[part.item];
  if (item.kind === 'exercise' && part.kind === 'rest') {
    return moveOn(session, items, doing(item, part.item, part.set + 1), now);
  }
  if (item.kind === 'exercise' && part.kind === 'exercise' && session.covered > 0) {
    const lastSet = { ...part, set: item.target.sets - 1 };
    return moveOn(session, withRunStopped(session, now), partAfter(session, lastSet), now);
  }
  // After a run, what is left to pass over is the Rest
  const first = part.kind === 'held' ? part.item + 1 : part.item;
  if (part.kind === 'held' && items[first].kind !== 'rest') return { session, ended: null };
  const passed = [first];
  const isUntouched = part.kind !== 'held' && item.kind === 'exercise' && item.result.sets.length === 0;
  if (isUntouched && items[part.item + 1]?.kind === 'rest') passed.push(part.item + 1);
  const isSkipped = items[first].kind === 'rest' || isUntouched;
  const changed = isSkipped
    ? items.map((each, index) => (passed.includes(index) ? { ...each, skipped: true } : each))
    : items;
  return moveOn(session, changed, firstPartOf(changed, passed.at(-1)! + 1), now);
}

/** Makes the Rest going on now longer. The Rest in the Workout keeps its length. */
export function addToRest(session: SessionInProgress): SessionInProgress {
  const { part } = session;
  return part.kind === 'rest' ? { ...session, part: { ...part, seconds: part.seconds + MORE_REST } } : session;
}

/**
 * Stops for good. The Set going on now isn't done, so only the Sets before it count. A run is
 * different: how far it got was measured, and is kept.
 */
export function endEarly(session: SessionInProgress, reason: string | null, now: number): Change {
  const items = session.covered > 0 ? withRunStopped(session, now) : session.items;
  return { session: { ...finished(session, items, now), endedEarly: { reason } }, ended: null };
}

/** Ends one that nobody came back to, as Ended Early at the moment something last happened in it. */
export const endAbandoned = (session: SessionInProgress, activeAt: number): Change =>
  endEarly(pause(session, activeAt), null, activeAt);

/**
 * The items that can still change places. What is going on now can't, nor can a Rest right after it.
 * So this starts with an Exercise, if there is one left.
 */
export function reorderable({ items, part }: SessionInProgress): SessionItem[] {
  if (part.kind === 'countdown') return items;
  const following = items.slice(part.item + 1);
  return following[0]?.kind === 'rest' ? following.slice(1) : following;
}

/** Takes the ids of all `reorderable` items. If those have changed in the meantime, this does nothing. */
export function reorder(session: SessionInProgress, ids: number[]): SessionInProgress {
  const movable = reorderable(session);
  const ordered = ids.flatMap((id) => movable.find((item) => item.id === id) ?? []);
  if (ordered.length !== movable.length || ids.length !== movable.length) return session;
  return { ...session, items: [...session.items.slice(0, session.items.length - movable.length), ...ordered] };
}

/** The Exercise that was last done or Skipped, and may need correcting. */
export function latestExercise({ items, part }: SessionInProgress): SessionExercise | undefined {
  if (part.kind === 'countdown') return undefined;
  const isUnderWay = items[part.item];
  return items
    .slice(0, part.item + 1)
    .filter((item) => item.kind === 'exercise')
    .findLast((item) => item !== isUnderWay || item.result.sets.length > 0);
}

export interface Correction {
  /** The Sets really done. */
  sets: Amounts[];
  /** How many Sets there were when the user began. Any done since then are kept. */
  replaces: number;
  weight: number | null;
}

export function correct<Any extends Pick<Session, 'items'>>(session: Any, id: number, correction: Correction): Any {
  const items = session.items.map((item) => {
    if (item.id !== id || item.kind === 'rest') return item;
    const before = item.result.sets;
    const sets = [...correction.sets, ...before.slice(correction.replaces)];
    // One the Session never got to stays that way if nothing is filled in
    const skipped = sets.length === 0 && (item.skipped || before.length > 0);
    // What is known of the Sets done since then stays too
    const known = before.length > correction.replaces ? item.result : {};
    return { ...item, skipped, result: { ...known, sets, weight: correction.weight } };
  });
  return { ...session, items };
}

export function pause(session: SessionInProgress, now: number): SessionInProgress {
  return session.pausedAt === null ? { ...session, pausedAt: now } : session;
}

export function resume(session: SessionInProgress, now: number): SessionInProgress {
  if (session.pausedAt === null) return session;
  const paused = now - session.pausedAt;
  return {
    ...session,
    pausedAt: null,
    pausedFor: session.pausedFor + paused,
    partStartedAt: session.partStartedAt + paused,
  };
}

/**
 * A Session the app was closed on, paused at the moment it was last saved. Nothing was heard or seen
 * after that, so a timer that would have run out since has not. Resuming works by any later clock,
 * even one that is behind, because only the time between two moments of the same clock ever counts.
 */
export const asInterrupted = ({ savedAt, activeAt: _, ...session }: StoredSession): SessionInProgress =>
  pause(session, savedAt);

/** Ends a Session the app was closed on, once it is too late to carry on with it. */
export const endCutOff = ({ savedAt, activeAt = savedAt, ...session }: StoredSession): Change =>
  endAbandoned(session, activeAt);

/** Null if the part has no timer, or it isn't running. */
export function partEndsAt({ part, partStartedAt, pausedAt }: SessionInProgress) {
  return part.seconds === null || pausedAt !== null ? null : partStartedAt + Math.round(part.seconds * 1000);
}

/** In seconds, and never below zero. Null if the part has no timer. */
export function secondsLeft({ part, partStartedAt, pausedAt }: SessionInProgress, now: number) {
  if (part.seconds === null) return null;
  return Math.max(0, part.seconds - ((pausedAt ?? now) - partStartedAt) / 1000);
}

/** The part that follows, or null at the end of the Workout. */
export function partAfter({ items }: Pick<Session, 'items'>, part: Part): Part | null {
  if (part.kind === 'countdown') return firstPartOf(items, 0);
  const { item: index, set } = part;
  const item = items[index];
  if (item.kind === 'rest' || set + 1 >= item.target.sets) {
    const next = firstPartOf(items, index + 1);
    const isRunOver = part.kind === 'exercise' && item.kind === 'exercise' && item.gps;
    return next && isRunOver ? { kind: 'held', item: index, set, seconds: null } : next;
  }
  if (part.kind === 'exercise' && item.restBetweenSets > 0) {
    return { kind: 'rest', item: index, set, seconds: item.restBetweenSets };
  }
  return doing(item, index, set + 1);
}

function firstPartOf(items: SessionItem[], index: number): Part | null {
  const item = items[index];
  if (!item) return null;
  if (item.kind === 'exercise') return doing(item, index, 0);
  // Nothing to rest for at the very end
  if (index === items.length - 1) return null;
  return { kind: 'rest', item: index, set: 0, seconds: item.seconds };
}

function doing({ target }: SessionExercise, index: number, set: number): Part {
  return { kind: 'exercise', item: index, set, seconds: target.type === 'time' ? target.amount : null };
}

function endPart(session: SessionInProgress, at: number, isGpsOn: boolean): Change {
  const { part } = session;
  const items = part.kind === 'exercise' ? withSetDone(session, at, isGpsOn) : session.items;
  const next = partAfter(session, part);
  const change = moveOn(session, items, next, at);
  if (!next) return change;
  const isExerciseDone = part.kind === 'exercise' && (next.kind === 'held' || (next.kind !== 'countdown' && next.item !== part.item));
  return { ...change, ended: isExerciseDone ? 'exercise' : 'timer' };
}

/** Starts the next part, still paused if it was, or finishes. A Workout of which nothing was finished isn't celebrated. */
function moveOn(session: SessionInProgress, items: SessionItem[], next: Part | null, at: number): Change {
  if (!next) {
    const done = finished(session, items, at);
    return { session: done, ended: hasFinishedExercise(done) ? 'workout' : null };
  }
  const { pausedAt, pausedFor } = session;
  return {
    session: {
      ...session,
      items,
      part: next,
      partStartedAt: at,
      pausedAt: pausedAt === null ? null : at,
      pausedFor: pausedFor + (pausedAt === null ? 0 : at - pausedAt),
      covered: 0,
      hadPoorSignal: false,
    },
    ended: null,
  };
}

function finished({ day, slot, startedAt, pausedAt, pausedFor }: SessionInProgress, items: SessionItem[], at: number): Session {
  const duration = ((pausedAt ?? at) - startedAt - pausedFor) / 1000;
  return { day, slot, startedAt, duration, endedEarly: null, handLogged: false, items };
}

/** Records the Set going on now, which ends at this moment. */
function withSetDone(session: SessionInProgress, at: number, isGpsOn: boolean): SessionItem[] {
  const { items, part, covered, hadPoorSignal } = session;
  return items.map((item, index) => {
    if (part.kind !== 'exercise' || index !== part.item || item.kind === 'rest') return item;
    const { result } = item;
    const sets = [...result.sets, setDone(item, session, at, isGpsOn)];
    const mayBeOff = item.gps && (hadPoorSignal || (isGpsOn && covered === 0));
    return {
      ...item,
      skipped: false,
      result: { ...result, sets, ...(mayBeOff && { mayBeOff: true as const }) },
    };
  });
}

/** Records how far the run going on now got. Its Set is only done if it had reached its Target already. */
function withRunStopped(session: SessionInProgress, now: number): SessionItem[] {
  const { part, pausedAt } = session;
  return withSetDone(session, pausedAt ?? now, true).map((item, index) => {
    if (part.kind !== 'exercise' || index !== part.item || item.kind === 'rest') return item;
    const isAtTarget = item.target.type === 'distance' && part.seconds !== null;
    return isAtTarget ? item : { ...item, result: { ...item.result, brokenOff: true as const } };
  });
}

/** What was measured. With nothing to measure it, assumes the Target was reached. */
function setDone({ target, gps }: SessionExercise, session: SessionInProgress, at: number, isGpsOn: boolean): Amounts {
  const { covered, partStartedAt } = session;
  if (!gps) return { [target.type]: target.amount };
  const time = (at - partStartedAt) / 1000;
  const distance = covered || (target.type === 'distance' && !isGpsOn ? target.amount : 0);
  return { ...(distance > 0 && { distance }), ...(time > 0 && { time }) };
}
