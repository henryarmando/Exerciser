import type { TrackingType } from '../exercises/exercise';
import type { Target } from '../plan/workout';
import type { Units } from '../settings/settings';

/**
 * The only place that turns stored amounts into words and typed text into stored amounts.
 * Reps, seconds, metres and kilograms are what is stored, whatever units the user chose.
 * On a screen, get `amountsIn` from `useAmounts`.
 */

interface Unit {
  /** How many metres or kilograms one of it is. */
  size: number;
  one: string;
  many: string;
  /** Under the number in a circle, or after a weight. */
  short(count: string): string;
  field: string;
}

const distances: Record<Units['distance'], Unit> = {
  miles: {
    size: 1609.344,
    one: 'mile',
    many: 'miles',
    short: (count) => (count === '1' ? 'mile' : 'miles'),
    field: 'Miles',
  },
  kilometres: { size: 1000, one: 'kilometre', many: 'kilometres', short: () => 'km', field: 'Kilometres' },
};

const weights: Record<Units['weight'], Unit> = {
  pounds: { size: 0.45359237, one: 'pound', many: 'pounds', short: () => 'lb', field: 'Weight in pounds' },
  kilograms: { size: 1, one: 'kilogram', many: 'kilograms', short: () => 'kg', field: 'Weight in kilograms' },
};

const plural = (count: number | string, one: string, many = `${one}s`) =>
  `${count} ${Number(count) === 1 ? one : many}`;

/** "1240" becomes "1,240" */
const withCommas = (digits: string) => digits.replace(/\B(?=(\d{3})+$)/g, ',');

/** At most two decimals, which is also all that can be typed, so typed amounts come back unchanged. */
const countOf = (unit: Unit, amount: number) => String(Number((amount / unit.size).toFixed(2)));

const inWords = (unit: Unit, amount: number) => plural(countOf(unit, amount), unit.one, unit.many);

function minutesAndSeconds(amount: number) {
  const seconds = Math.round(amount);
  return [Math.floor(seconds / 60), seconds % 60];
}

// ---- The same in any units ----

/** "60 seconds" */
export const restLength = (seconds: number) => plural(seconds, 'second');

export const restInWords = (seconds: number) => `Rest for ${restLength(seconds)}`;

/** "about 33 minutes", "about 1 hour 5 minutes" */
export function roughDuration(seconds: number) {
  const total = Math.max(1, Math.round(seconds / 60));
  const [hours, minutes] = [Math.floor(total / 60), total % 60];
  const words = [hours && plural(hours, 'hour'), minutes && plural(minutes, 'minute')];
  return `about ${words.filter(Boolean).join(' ')}`;
}

/** Sets added up over many Exercises or days: "1 set", "2,148 sets" */
export const totalSetsInWords = (count: number) => plural(count, 'set').replace(/\d+/, withCommas);

/** For a length added up from many: "1 minute 30 seconds", and from an hour on "5 hours 12 minutes" */
export function totalTimeInWords(amount: number) {
  const { hours, minutes, seconds } = hoursMinutesSeconds(amount);
  const words = [hours && plural(hours, 'hour'), minutes && plural(minutes, 'minute'), seconds && plural(seconds, 'second')];
  return words.filter(Boolean).join(' ') || '0 seconds';
}

/** The same where there is little room: "45 sec", "33 min", "5h 12m", "105h" */
export function shortTotalTime(amount: number) {
  const { hours, minutes, seconds } = hoursMinutesSeconds(amount);
  if (hours) return minutes && hours < 100 ? `${hours}h ${minutes}m` : `${hours}h`;
  return minutes ? `${minutes} min` : `${seconds} sec`;
}

/** To the second below an hour, and to the minute from there. */
function hoursMinutesSeconds(amount: number) {
  const [minutes, seconds] = minutesAndSeconds(amount);
  if (minutes < 60) return { hours: 0, minutes, seconds };
  const rounded = Math.round(amount / 60);
  return { hours: Math.floor(rounded / 60), minutes: rounded % 60, seconds: 0 };
}

/** As on a timer: "3:24", "1:05:00" */
export function onTimer(seconds: number) {
  const [minutes, rest] = minutesAndSeconds(seconds);
  const two = (number: number) => String(number).padStart(2, '0');
  return minutes < 60
    ? `${minutes}:${two(rest)}`
    : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(rest)}`;
}

/** Everything that is typed as a number. `rest` is any Rest, between Exercises or Sets. */
export type Measure = TrackingType | 'weight' | 'sets' | 'rest' | 'totalReps' | 'totalTime';

/** How an amount added up over a week, month or year is typed. It can be far larger than one planned Set. */
export const totalMeasures: Record<TrackingType, Measure> = {
  reps: 'totalReps',
  time: 'totalTime',
  distance: 'distance',
};

export const allowsDecimals = (measure: Measure) => measure === 'distance' || measure === 'weight';

/** What is left of typed text once anything that can't be part of the number is dropped. */
export function acceptedText(measure: Measure, text: string) {
  const digits = text.replace(',', '.').replace(/[^\d.]/g, '');
  if (measure === 'totalReps') return digits.match(/^\d{0,6}/)![0];
  const pattern = allowsDecimals(measure) ? /^\d{0,4}(\.\d{0,2})?/ : /^\d{0,4}/;
  return digits.match(pattern)![0];
}

interface Entry {
  /** What each text field is called. Most amounts need only one. */
  fields: string[];
  toTexts(amount: number): string[];
  toAmount(numbers: number[]): number;
}

const wholeNumber = (field: string): Entry => ({
  fields: [field],
  toTexts: (amount) => [String(amount)],
  toAmount: ([number]) => number,
});

const converted = (unit: Unit): Entry => ({
  fields: [unit.field],
  toTexts: (amount) => [countOf(unit, amount)],
  toAmount: ([number]) => number * unit.size,
});

// ---- In the chosen units ----

export function amountsIn(units: Units) {
  const distance = distances[units.distance];
  const weight = weights[units.weight];

  const entries: Record<Measure, Entry> = {
    reps: wholeNumber('Number of reps'),
    sets: wholeNumber('Sets'),
    rest: wholeNumber('Rest in seconds'),
    time: {
      fields: ['Minutes', 'Seconds'],
      toTexts: (amount) => minutesAndSeconds(amount).map(String),
      toAmount: ([minutes, seconds]) => minutes * 60 + seconds,
    },
    totalReps: wholeNumber('Number of reps'),
    totalTime: {
      fields: ['Hours', 'Minutes'],
      toTexts: (amount) => minutesAndSeconds(amount / 60).map(String), // An hour is to a minute as a minute to a second
      toAmount: ([hours, minutes]) => hours * 3600 + minutes * 60,
    },
    distance: converted(distance),
    weight: converted(weight),
  };

  /** "10 reps", "1 minute 30 seconds", "3.1 miles" */
  function amountInWords({ type, amount }: Pick<Target, 'type' | 'amount'>) {
    if (type === 'reps') return plural(amount, 'rep');
    if (type === 'distance') return inWords(distance, amount);
    const [minutes, seconds] = minutesAndSeconds(amount);
    return [minutes && plural(minutes, 'minute'), seconds && plural(seconds, 'second')].filter(Boolean).join(' ');
  }

  /** The same for an amount added up from many, which can be large: "1,240 reps", "5 hours 12 minutes" */
  function totalInWords({ type, amount }: Pick<Target, 'type' | 'amount'>) {
    if (type === 'time') return totalTimeInWords(amount);
    return amountInWords({ type, amount }).replace(/\d+/, withCommas);
  }

  /** What the fields show for a stored amount, or for none. */
  function textsFor(measure: Measure, amount: number | null): string[] {
    const { fields, toTexts } = entries[measure];
    return amount === null ? fields.map(() => '') : toTexts(amount);
  }

  const weightInWords = (amount: number) => inWords(weight, amount);

  /** Always with two decimals, so it changes steadily. Never says a distance is reached before it is. */
  const hundredthsOf = (metres: number) => Math.floor((metres / distance.size) * 100 + 1e-6);
  const distanceSoFar = (metres: number) => `${(hundredthsOf(metres) / 100).toFixed(2)} ${distance.many}`;

  /** "10, 10, 8 reps", with everything that was measured of a run: "1.02 miles in 10 minutes 12 seconds" */
  function setsInWords(type: TrackingType, sets: Partial<Record<TrackingType, number>>[], weight: number | null) {
    const isRun = sets.some((set) => set.distance && set.time);
    const words = isRun || sets.some((set) => !set[type]) ? eachInWords(sets) : amountsInWords(type, sets.map((set) => set[type]!));
    return weight === null ? words : `${words} with ${weightInWords(weight)}`;
  }

  const eachInWords = (sets: Partial<Record<TrackingType, number>>[]) =>
    sets
      .map(({ reps, distance, time }) =>
        [
          reps && amountInWords({ type: 'reps', amount: reps }),
          distance && amountInWords({ type: 'distance', amount: distance }),
          time && amountInWords({ type: 'time', amount: time }),
        ]
          .filter(Boolean)
          .join(' in '),
      )
      .join(', ');

  function amountsInWords(type: TrackingType, amounts: number[]) {
    const count = amounts.length;
    const isSame = amounts.every((amount) => amount === amounts[0]);
    const last = amountInWords({ type, amount: amounts[count - 1] });
    const each = type === 'reps' ? String : (amount: number) => amountInWords({ type, amount });
    if (isSame) return count === 1 ? last : `${count} sets of ${each(amounts[0])}`;
    return [...amounts.slice(0, -1).map(each), last].join(', ');
  }

  return {
    /** The unit of distance, such as a "mile", and how many metres it is. */
    distanceUnit: { name: distance.one, metres: distance.size },
    amountInWords,
    totalInWords,
    weightInWords,
    textsFor,

    /** What was done, Set by Set: "3 sets of 10", "10, 10, 8 reps", "1 minute, 45 seconds with 20 pounds" */
    setsInWords,

    /** "0.42 miles" */
    distanceSoFar,

    /** "0.58 miles", which with the distance so far always makes up the Target as it is shown. */
    distanceToGo(target: number, covered: number) {
      const left = covered >= target ? 0 : Number(countOf(distance, target)) - hundredthsOf(covered) / 100;
      return plural(String(Number(Math.max(0, left).toFixed(2))), distance.one, distance.many);
    },

    /** The large number and the small unit under it, such as "1:30" and "min". */
    amountInCircle({ type, amount }: Pick<Target, 'type' | 'amount'>): { number: string; unit: string } {
      if (type === 'reps') return { number: String(amount), unit: amount === 1 ? 'rep' : 'reps' };
      if (type === 'distance') {
        const number = countOf(distance, amount);
        return { number, unit: distance.short(number) };
      }
      const [minutes, seconds] = minutesAndSeconds(amount);
      if (minutes === 0) return { number: String(seconds), unit: 'sec' };
      return { number: seconds ? `${minutes}:${String(seconds).padStart(2, '0')}` : String(minutes), unit: 'min' };
    },

    /** "3 sets, 15 lb" */
    setsAndWeight(target: Target) {
      const sets = plural(target.sets, 'set');
      if (target.weight === null) return sets;
      const count = countOf(weight, target.weight);
      return `${sets}, ${count} ${weight.short(count)}`;
    },

    /** The whole Target, for a screen reader: "10 reps, 3 sets, 15 pounds" */
    targetInWords(target: Target) {
      const words = [amountInWords(target), plural(target.sets, 'set')];
      if (target.weight !== null) words.push(weightInWords(target.weight));
      return words.join(', ');
    },

    /** The Target in the middle of a sentence: "3 sets of 15", "5 minutes", "12 reps with 20 pounds" */
    targetInPhrase(target: Target) {
      const { type, amount, sets } = target;
      const each = type === 'reps' && sets > 1 ? String(amount) : amountInWords(target);
      const words = sets > 1 ? `${plural(sets, 'set')} of ${each}` : each;
      return target.weight === null ? words : `${words} with ${weightInWords(target.weight)}`;
    },

    fieldsFor: (measure: Measure) => entries[measure].fields,

    /**
     * The amount to store, or null if the fields are empty or say zero.
     * An amount whose text wasn't changed is kept to the last decimal, however roughly it was shown.
     */
    amountFrom(measure: Measure, texts: string[], original: number | null = null): number | null {
      if (original !== null && textsFor(measure, original).join() === texts.join()) return original;
      return entries[measure].toAmount(texts.map((text) => Number(text) || 0)) || null;
    },
  };
}
