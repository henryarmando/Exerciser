import type { Category, TrackingType } from '../exercises/exercise';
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
  sets: Partial<Record<TrackingType, number>>[];
  /** In kilograms. */
  weight: number | null;
}

export interface SessionInProgress extends Omit<Session, 'duration' | 'endedEarly' | 'handLogged'> {
  startedAt: number;
  part: Part;
  partStartedAt: number;
  /** Null while it runs. */
  pausedAt: number | null;
  /** In milliseconds, over all pauses that have ended. */
  pausedFor: number;
}

/** As it is stored. The app may be closed at any moment, and this is how far it is known to have got. */
export interface StoredSession extends SessionInProgress {
  savedAt: number;
}

export type Part =
  | { kind: 'countdown'; seconds: number }
  /** Doing one Set. Without `seconds` it lasts until the user says it is done. */
  | { kind: 'exercise'; item: number; set: number; seconds: number | null }
  /** A Rest from the Workout, or, when `item` is an Exercise, the pause after one of its Sets. */
  | { kind: 'rest'; item: number; set: number; seconds: number };

/** Whether every Set of its Target was done, however much was achieved in each. */
export const isFinished = (item: SessionItem): item is SessionExercise =>
  item.kind === 'exercise' && item.result.sets.length >= item.target.sets;

/** Whether at least one Exercise was finished, which is what makes a day a Workout Day. */
export const hasFinishedExercise = ({ items }: Pick<Session, 'items'>) => items.some(isFinished);

/** Whether anything at all was done, if only one Set. */
export const hasResults = ({ items }: Pick<Session, 'items'>) =>
  items.some((item) => item.kind === 'exercise' && item.result.sets.length > 0);

const setsDone = ({ items }: Pick<Session, 'items'>) =>
  items.reduce((total, item) => total + (item.kind === 'exercise' ? item.result.sets.length : 0), 0);

/** Adds a Session to those of other days. If its day already has one in which as much was done, that one stays. */
export function withSession(sessions: Record<Day, Session>, session: Session): Record<Day, Session> {
  const existing = sessions[session.day];
  const isWorthMore = existing && hasResults(existing) && setsDone(existing) >= setsDone(session);
  return isWorthMore ? sessions : { ...sessions, [session.day]: session };
}

/** What came to an end: only a timer, or also the last Set of an Exercise, or also the whole Workout. */
export type Ended = 'timer' | 'exercise' | 'workout';

export interface Change {
  session: SessionInProgress | Session;
  /** The latest thing that ended, if anything did. */
  ended: Ended | null;
}

const STARTING_COUNTDOWN = 3;
const MORE_REST = 15;

export const isInProgress = (session: SessionInProgress | Session): session is SessionInProgress =>
  'part' in session;

export function begin(day: Day, items: SessionItem[], now: number): SessionInProgress {
  return {
    day,
    startedAt: now,
    items,
    part: { kind: 'countdown', seconds: STARTING_COUNTDOWN },
    partStartedAt: now,
    pausedAt: null,
    pausedFor: 0,
  };
}

/** Moves through every timer that has ended by now, each at the time it was planned to end. */
export function advance(session: SessionInProgress, now: number): Change {
  let change: Change = { session, ended: null };
  while (isInProgress(change.session)) {
    const endsAt = partEndsAt(change.session);
    if (endsAt === null || endsAt > now) break;
    change = endPart(change.session, endsAt);
  }
  return change;
}

/** The user finished a Set that has no timer. At any other moment, this does nothing. */
export function completeSet(session: SessionInProgress, now: number): Change {
  const { part, pausedAt } = session;
  if (part.kind !== 'exercise' || part.seconds !== null || pausedAt !== null) return { session, ended: null };
  return endPart(session, now);
}

/**
 * Passes over the item, or only over the pause between two Sets. An Exercise of which nothing was
 * done takes the Rest after it along, because there is nothing to rest from.
 */
export function skip(session: SessionInProgress, now: number): Change {
  const { items, part } = session;
  if (part.kind === 'countdown') return { session, ended: null };
  const item = items[part.item];
  if (item.kind === 'exercise' && part.kind === 'rest') {
    return moveOn(session, items, doing(item, part.item, part.set + 1), now);
  }
  const passed = [part.item];
  const isUntouched = item.kind === 'exercise' && item.result.sets.length === 0;
  if (isUntouched && items[part.item + 1]?.kind === 'rest') passed.push(part.item + 1);
  const isSkipped = item.kind === 'rest' || isUntouched;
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

/** Stops for good. The Set going on now isn't done, so only the Sets before it count. */
export function endEarly(session: SessionInProgress, reason: string | null, now: number): Change {
  return { session: { ...finished(session, session.items, now), endedEarly: { reason } }, ended: null };
}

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
  sets: Result['sets'];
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
    return { ...item, skipped, result: { sets, weight: correction.weight } };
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
export const interrupted = ({ savedAt, ...session }: StoredSession): SessionInProgress => pause(session, savedAt);

/** Null if the part has no timer, or it isn't running. */
export function partEndsAt({ part, partStartedAt, pausedAt }: SessionInProgress) {
  return part.seconds === null || pausedAt !== null ? null : partStartedAt + part.seconds * 1000;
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
  if (item.kind === 'rest' || set + 1 >= item.target.sets) return firstPartOf(items, index + 1);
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

function endPart(session: SessionInProgress, at: number): Change {
  const { part } = session;
  const items = part.kind === 'exercise' ? withSetDone(session.items, part.item) : session.items;
  const next = partAfter(session, part);
  const change = moveOn(session, items, next, at);
  if (!next) return change;
  const isExerciseDone = part.kind === 'exercise' && !(next.kind !== 'countdown' && next.item === part.item);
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
    },
    ended: null,
  };
}

function finished({ day, startedAt, pausedAt, pausedFor }: SessionInProgress, items: SessionItem[], at: number): Session {
  const duration = ((pausedAt ?? at) - startedAt - pausedFor) / 1000;
  return { day, startedAt, duration, endedEarly: null, handLogged: false, items };
}

/** Assumes the Target was reached. */
function withSetDone(items: SessionItem[], index: number): SessionItem[] {
  return items.map((item, other) => {
    if (other !== index || item.kind === 'rest') return item;
    const { target, result } = item;
    return { ...item, skipped: false, result: { ...result, sets: [...result.sets, { [target.type]: target.amount }] } };
  });
}
