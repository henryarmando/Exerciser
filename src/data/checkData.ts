import { CATEGORIES, TRACKING_TYPES } from '../exercises/exercise';
import { GOAL_PERIODS } from '../goals/goal';
import { EVERY } from '../plan/repeat';
import { DISTANCE_UNITS, WEEK_STARTS, WEIGHT_UNITS } from '../settings/settings';
import { STREAK_RULES } from '../streak/streak';
import type { SavedData } from './savedData';

/**
 * Whether data from outside the app is everything the app takes for granted about its own. Data that
 * isn't would replace good data and then crash the app each time it opens, with no way back.
 *
 * When SavedData changes, change this too. Fields this doesn't know are left alone.
 */
export function isWhole(data: unknown): data is SavedData {
  return hasRightShape(data) && fitsTogether(data as SavedData);
}

type Check = (value: any) => boolean;

const is = (type: 'string' | 'boolean'): Check => (value) => typeof value === type;
const oneOf = (values: readonly unknown[]): Check => (value) => values.includes(value);
const orNull = (check: Check): Check => (value) => value === null || check(value);
const isObject: Check = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check);
const someOf = (check: Check): Check => (value) => value?.length > 0 && listOf(check)(value);
/** The `optional` ones needn't be there, but if they are, they must be right. */
const shape = (checks: Record<string, Check>, optional: Record<string, Check> = {}): Check => {
  const [all, others] = [Object.entries(checks), Object.entries(optional)];
  return (value) =>
    isObject(value) &&
    all.every(([key, check]) => Object.hasOwn(value, key) && check(value[key])) &&
    others.every(([key, check]) => !Object.hasOwn(value, key) || check(value[key]));
};
/** One of several shapes, told apart by `kind`. */
const kinds = (checks: Record<string, Check>): Check => (value) =>
  isObject(value) && Object.hasOwn(checks, value.kind) && checks[value.kind](value);

const isTrue: Check = (value) => value === true;
const isNumber: Check = (value) => Number.isFinite(value);
/** Far above anything that can be typed or done, and low enough that adding up stays exact. */
const isAmount: Check = (value) => isNumber(value) && value > 0 && value <= 1e9;
const isLength: Check = (value) => value === 0 || isAmount(value);
const isCount: Check = (value) => Number.isInteger(value) && value >= 1 && value <= 9999;
const isIndex: Check = (value) => Number.isInteger(value) && value >= 0;
const isId: Check = (value) => Number.isSafeInteger(value) && value >= 1;
/** In milliseconds since 1970, as far as dates go. */
const isMoment: Check = (value) => isNumber(value) && Math.abs(value) <= 8.64e15;
const isTime: Check = (value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
/** No phone's clock starts before 1970, and an earlier day would have the app go through centuries of weeks. */
const isDay: Check = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || value < '1970') return false;
  const date = new Date(`${value}T00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};
const byDay = (check: Check): Check => (value) =>
  isObject(value) && Object.entries(value).every(([day, each]) => isDay(day) && check(each));

const trackingType = oneOf(TRACKING_TYPES);
const exercise = shape({
  id: isId,
  name: (value) => is('string')(value) && value !== '',
  description: is('string'),
  category: oneOf(CATEGORIES),
  trackingTypes: someOf(trackingType),
});

const planned = {
  exerciseId: isId,
  target: shape({ type: trackingType, amount: isAmount, sets: isCount, weight: orNull(isAmount) }),
  restBetweenSets: isLength,
  gps: is('boolean'),
};
const item = { id: isId };
const rest = { ...item, seconds: isLength };
const workout = shape({
  time: orNull(isTime),
  items: listOf(kinds({ exercise: shape({ ...item, ...planned }), rest: shape(rest) })),
});
const repeatingItem = shape({
  id: isId,
  restId: isId,
  until: orNull(isDay),
  parts: someOf(
    shape({
      from: isDay,
      repeat: shape({ every: oneOf(EVERY), anchor: isDay }),
      planned: shape(planned),
      rest: orNull(isLength),
      place: isNumber,
    }),
  ),
});
const usualTime = shape({ from: isDay, weekday: orNull(oneOf([0, 1, 2, 3, 4, 5, 6])), time: orNull(isTime) });

const setDone: Check = (value) =>
  isObject(value) && Object.entries(value).every(([type, amount]) => trackingType(type) && isAmount(amount));
const sessionItem = kinds({
  exercise: shape({
    ...item,
    ...planned,
    name: is('string'),
    category: oneOf(CATEGORIES),
    result: shape({ sets: listOf(setDone), weight: orNull(isAmount) }, { mayBeOff: isTrue, brokenOff: isTrue }),
    skipped: is('boolean'),
  }),
  rest: shape({ ...rest, skipped: is('boolean') }),
});
const session = shape({
  day: isDay,
  slot: isIndex,
  startedAt: orNull(isMoment),
  duration: isLength,
  endedEarly: orNull(shape({ reason: orNull(is('string')) })),
  handLogged: is('boolean'),
  items: listOf(sessionItem),
});
const place = { item: isIndex, set: isIndex };
const sessionInProgress = shape({
  day: isDay,
  slot: isIndex,
  startedAt: isMoment,
  items: someOf(sessionItem),
  part: kinds({
    countdown: shape({ seconds: isLength }),
    exercise: shape({ ...place, seconds: orNull(isLength) }),
    rest: shape({ ...place, seconds: isLength }),
    held: shape({ ...place, seconds: (value) => value === null }),
  }),
  partStartedAt: isMoment,
  pausedAt: orNull(isMoment),
  pausedFor: isNumber,
  covered: isLength,
  hadPoorSignal: is('boolean'),
  savedAt: isMoment,
}, { activeAt: isMoment });

const hasRightShape = shape({
  welcomeDismissed: is('boolean'),
  exercises: listOf(exercise),
  nextExerciseId: isId,
  deletedExercises: listOf(exercise),
  plans: someOf(
    shape({ workouts: byDay(workout), repeatingItems: listOf(repeatingItem), usualTimes: listOf(usualTime) }),
  ),
  nextItemId: isId,
  settings: shape({
    units: shape({ distance: oneOf(DISTANCE_UNITS), weight: oneOf(WEIGHT_UNITS) }),
    weekStart: oneOf(WEEK_STARTS),
    defaultRest: isAmount,
    automaticRests: is('boolean'),
    streakRules: someOf(shape({ from: orNull(isDay), rule: oneOf(STREAK_RULES) })),
    reminders: shape({ workout: is('boolean'), evening: is('boolean'), eveningTime: isTime }),
  }),
  sessions: byDay(someOf(session)),
  sessionInProgress: orNull(sessionInProgress),
  goals: listOf(
    shape({
      exerciseId: isId,
      every: oneOf(GOAL_PERIODS),
      type: trackingType,
      from: isDay,
      amount: orNull(isAmount),
      celebratedOn: orNull(isDay),
    }),
  ),
});

/** What one part says about another: every Exercise can be found, and no id will be given out twice. */
function fitsTogether(data: SavedData) {
  const { exercises, deletedExercises, plans, sessions, sessionInProgress, goals, settings } = data;
  const known = new Set([...exercises, ...deletedExercises].map(({ id }) => id));
  const repeatingItems = plans.flatMap((plan) => plan.repeatingItems);
  const workouts = plans.flatMap((plan) => Object.values(plan.workouts));
  const lists = [...workouts, ...Object.values(sessions).flat(), ...(sessionInProgress ? [sessionInProgress] : [])];
  const isKnown = ({ exerciseId }: { exerciseId: number }) => known.has(exerciseId);
  const areUnique = (all: { id: number }[]) => new Set(all.map(({ id }) => id)).size === all.length;
  const isFree = (next: number) => (id: number) => id < next;
  return (
    areUnique([...exercises, ...deletedExercises]) &&
    [...known].every(isFree(data.nextExerciseId)) &&
    areUnique(repeatingItems) &&
    repeatingItems.every(
      ({ id, restId, parts }) =>
        [id, restId].every(isFree(data.nextItemId)) && parts.every((part) => isKnown(part.planned)),
    ) &&
    lists.every(
      ({ items }) =>
        items.every((each) => isFree(data.nextItemId)(each.id) && (each.kind === 'rest' || isKnown(each))),
    ) &&
    goals.every(isKnown) &&
    Object.entries(sessions).every(
      ([day, all]) => all.every((each) => each.day === day) && new Set(all.map(({ slot }) => slot)).size === all.length,
    ) &&
    settings.streakRules[0].from === null && // Without it, days before the first choice have no rule
    (sessionInProgress === null || isSomewhere(sessionInProgress))
  );
}

/** Whether a Session is at something it has. */
function isSomewhere({ items, part }: NonNullable<SavedData['sessionInProgress']>) {
  if (part.kind === 'countdown') return true;
  const at = items[part.item];
  if (!at) return false;
  return at.kind === 'exercise' ? part.set < at.target.sets : part.kind === 'rest';
}
