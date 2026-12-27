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
  startedAt: number;
  /** In seconds, without the time it was paused. */
  duration: number;
  items: SessionItem[];
}

export type SessionItem = SessionExercise | RestItem;

export interface SessionExercise extends ExerciseItem {
  name: string;
  category: Category;
  result: Result;
}

/** What was achieved. The Exercise is finished once it has as many Sets as its Target. */
export interface Result {
  /** One for each Set done, each with whatever was measured, in seconds, metres or reps. */
  sets: Partial<Record<TrackingType, number>>[];
  /** In kilograms. */
  weight: number | null;
}

export interface SessionInProgress extends Omit<Session, 'duration'> {
  part: Part;
  partStartedAt: number;
  /** Null while it runs. */
  pausedAt: number | null;
  /** In milliseconds, over all pauses that have ended. */
  pausedFor: number;
}

export type Part =
  | { kind: 'countdown'; seconds: number }
  /** Doing one Set. Without `seconds` it lasts until the user says it is done. */
  | { kind: 'exercise'; item: number; set: number; seconds: number | null }
  /** A Rest from the Workout, or, when `item` is an Exercise, the pause after one of its Sets. */
  | { kind: 'rest'; item: number; set: number; seconds: number };

/** What came to an end: only a timer, or also the last Set of an Exercise, or also the whole Workout. */
export type Ended = 'timer' | 'exercise' | 'workout';

export interface Change {
  session: SessionInProgress | Session;
  /** The latest thing that ended, if anything did. */
  ended: Ended | null;
}

const STARTING_COUNTDOWN = 3;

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
  const { part, day, startedAt, pausedFor } = session;
  const items = part.kind === 'exercise' ? withSetDone(session.items, part.item) : session.items;
  const next = partAfter(session, part);
  if (!next) {
    return { session: { day, startedAt, duration: (at - startedAt - pausedFor) / 1000, items }, ended: 'workout' };
  }
  const isExerciseDone = part.kind === 'exercise' && !(next.kind !== 'countdown' && next.item === part.item);
  return {
    session: { ...session, items, part: next, partStartedAt: at },
    ended: isExerciseDone ? 'exercise' : 'timer',
  };
}

/** Assumes the Target was reached. */
function withSetDone(items: SessionItem[], index: number): SessionItem[] {
  return items.map((item, other) => {
    if (other !== index || item.kind === 'rest') return item;
    const { target, result } = item;
    return { ...item, result: { ...result, sets: [...result.sets, { [target.type]: target.amount }] } };
  });
}
