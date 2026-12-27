import type { TrackingType } from '../exercises/exercise';
import { periodAfter, samePointBefore, type Period } from '../periods/period';
import { dayBefore, type Day } from '../plan/day';
import type { Session } from '../session/session';
import { sessionsIn, totalOf } from './totals';

/** The days compared, first and last. */
type Stretch = Pick<Period, 'first' | 'last'>;

export type Growth =
  /** The period's first day, with nothing done on it yet. */
  | { kind: 'just-begun' }
  /** This was never measured before the end of the earlier days, so more than nothing would say little. */
  | { kind: 'nothing-earlier' }
  | { kind: 'compared'; change: 'more' | 'same' | 'less'; now: number; before: number; days: Stretch; daysBefore: Stretch };

/** Up to a twentieth more or less is about the same. */
const SAME = 0.05;
/** So is less than this, which could be how it was measured rather than what was done. */
const TOO_LITTLE: Record<TrackingType, number> = { reps: 0, time: 5, distance: 50 };

/**
 * The change in an Exercise's total against the period before. A period that is over is compared
 * whole. The one going on is compared up to the same point: as many days into a week, or the same
 * date in a month or year. Today is part of that only once the Exercise was done today, because
 * until then an unfinished day would stand against a whole one.
 *
 * `sessions` has only the one Exercise, and starts with the oldest.
 */
export function growthOf(sessions: Session[], type: TrackingType, period: Period, today: Day): Growth {
  const previous = periodAfter(period, -1);
  const isOver = period.last < today;
  const isDoneToday = sessions.some(({ day }) => day === today);
  const last = isOver ? period.last : isDoneToday ? today : dayBefore(today);
  if (last < period.first) return { kind: 'just-begun' };

  const days = { first: period.first, last };
  const daysBefore = { first: previous.first, last: isOver ? previous.last : samePointBefore(period, last) };
  const start = sessions.find((session) => totalOf([session], type) > 0);
  if (!start || start.day > daysBefore.last) return { kind: 'nothing-earlier' };

  const now = totalOf(sessionsIn(sessions, days), type);
  const before = totalOf(sessionsIn(sessions, daysBefore), type);
  const difference = Math.abs(now - before);
  const isSame = difference <= Math.max(before * SAME, TOO_LITTLE[type]);
  return { kind: 'compared', change: isSame ? 'same' : now > before ? 'more' : 'less', now, before, days, daysBefore };
}
