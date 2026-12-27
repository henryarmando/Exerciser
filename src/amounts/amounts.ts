import type { TrackingType } from '../exercises/exercise';
import type { Target } from '../plan/workout';

/**
 * The only place that turns stored amounts into words and typed text into stored amounts.
 * Reps, seconds, metres and kilograms are what is stored.
 */

const METRES_IN_A_MILE = 1609.344;
const KILOGRAMS_IN_A_POUND = 0.45359237;

const plural = (count: number | string, one: string, many = `${one}s`) =>
  `${count} ${Number(count) === 1 ? one : many}`;

/** At most two decimals, which is also all that can be typed, so typed amounts come back unchanged. */
const decimal = (value: number) => String(Number(value.toFixed(2)));

function minutesAndSeconds(amount: number) {
  const seconds = Math.round(amount);
  return [Math.floor(seconds / 60), seconds % 60];
}

// ---- Showing ----

/** The large number and the small unit under it, such as "1:30" and "min". */
export function amountInCircle({ type, amount }: Pick<Target, 'type' | 'amount'>): { number: string; unit: string } {
  if (type === 'reps') return { number: String(amount), unit: amount === 1 ? 'rep' : 'reps' };
  if (type === 'distance') {
    const miles = decimal(amount / METRES_IN_A_MILE);
    return { number: miles, unit: miles === '1' ? 'mile' : 'miles' };
  }
  const [minutes, seconds] = minutesAndSeconds(amount);
  if (minutes === 0) return { number: String(seconds), unit: 'sec' };
  return { number: seconds ? `${minutes}:${String(seconds).padStart(2, '0')}` : String(minutes), unit: 'min' };
}

/** "10 reps", "1 minute 30 seconds", "3.1 miles" */
export function amountInWords({ type, amount }: Pick<Target, 'type' | 'amount'>) {
  if (type === 'reps') return plural(amount, 'rep');
  if (type === 'distance') return plural(decimal(amount / METRES_IN_A_MILE), 'mile');
  const [minutes, seconds] = minutesAndSeconds(amount);
  return [minutes && plural(minutes, 'minute'), seconds && plural(seconds, 'second')].filter(Boolean).join(' ');
}

/** "3 sets, 15 lb" */
export function setsAndWeight({ sets, weight }: Target) {
  const inSets = plural(sets, 'set');
  return weight === null ? inSets : `${inSets}, ${decimal(weight / KILOGRAMS_IN_A_POUND)} lb`;
}

/** The whole Target, for a screen reader: "10 reps, 3 sets, 15 pounds" */
export function targetInWords(target: Target) {
  const words = [amountInWords(target), plural(target.sets, 'set')];
  if (target.weight !== null) words.push(plural(decimal(target.weight / KILOGRAMS_IN_A_POUND), 'pound'));
  return words.join(', ');
}

export const restInWords = (seconds: number) => `Rest for ${plural(seconds, 'second')}`;

/** "about 33 minutes", "about 1 hour 5 minutes" */
export function roughDuration(seconds: number) {
  const total = Math.max(1, Math.round(seconds / 60));
  const [hours, minutes] = [Math.floor(total / 60), total % 60];
  const words = [hours && plural(hours, 'hour'), minutes && plural(minutes, 'minute')];
  return `about ${words.filter(Boolean).join(' ')}`;
}

/** The Target in the middle of a sentence: "3 sets of 15", "5 minutes", "12 reps with 20 pounds" */
export function targetInPhrase(target: Target) {
  const { type, amount, sets, weight } = target;
  const inSets = type === 'reps' ? String(amount) : amountInWords(target);
  const words = sets === 1 ? amountInWords(target) : `${plural(sets, 'set')} of ${inSets}`;
  return weight === null ? words : `${words} with ${plural(decimal(weight / KILOGRAMS_IN_A_POUND), 'pound')}`;
}

/** As on a timer: "3:24", "1:05:00" */
export function onTimer(seconds: number) {
  const [minutes, rest] = minutesAndSeconds(seconds);
  const two = (number: number) => String(number).padStart(2, '0');
  return minutes < 60
    ? `${minutes}:${two(rest)}`
    : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(rest)}`;
}

// ---- Typing ----

/** Everything that is typed as a number. `rest` is any Rest, between Exercises or Sets. */
export type Measure = TrackingType | 'weight' | 'sets' | 'rest';

interface Entry {
  /** What each text field is called. Most amounts need only one. */
  fields: string[];
  allowsDecimals: boolean;
  toTexts(amount: number): string[];
  toAmount(numbers: number[]): number;
}

const wholeNumber = (field: string): Entry => ({
  fields: [field],
  allowsDecimals: false,
  toTexts: (amount) => [String(amount)],
  toAmount: ([number]) => number,
});

const converted = (field: string, storedInOne: number): Entry => ({
  fields: [field],
  allowsDecimals: true,
  toTexts: (amount) => [decimal(amount / storedInOne)],
  toAmount: ([number]) => number * storedInOne,
});

const entries: Record<Measure, Entry> = {
  reps: wholeNumber('Number of reps'),
  sets: wholeNumber('Sets'),
  rest: wholeNumber('Rest in seconds'),
  time: {
    fields: ['Minutes', 'Seconds'],
    allowsDecimals: false,
    toTexts: (amount) => minutesAndSeconds(amount).map(String),
    toAmount: ([minutes, seconds]) => minutes * 60 + seconds,
  },
  distance: converted('Miles', METRES_IN_A_MILE),
  weight: converted('Weight in pounds', KILOGRAMS_IN_A_POUND),
};

export const fieldsFor = (measure: Measure) => entries[measure].fields;
export const allowsDecimals = (measure: Measure) => entries[measure].allowsDecimals;

/** What the fields show for a stored amount, or for none. */
export function textsFor(measure: Measure, amount: number | null): string[] {
  const { fields, toTexts } = entries[measure];
  return amount === null ? fields.map(() => '') : toTexts(amount);
}

/** What is left of typed text once anything that can't be part of the number is dropped. */
export function acceptedText(measure: Measure, text: string) {
  const digits = text.replace(',', '.').replace(/[^\d.]/g, '');
  const pattern = entries[measure].allowsDecimals ? /^\d{0,4}(\.\d{0,2})?/ : /^\d{0,4}/;
  return digits.match(pattern)![0];
}

/**
 * The amount to store, or null if the fields are empty or say zero.
 * An amount whose text wasn't changed is kept to the last decimal, however roughly it was shown.
 */
export function amountFrom(measure: Measure, texts: string[], original: number | null = null): number | null {
  if (original !== null && textsFor(measure, original).join() === texts.join()) return original;
  return entries[measure].toAmount(texts.map((text) => Number(text) || 0)) || null;
}
