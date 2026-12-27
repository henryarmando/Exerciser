import type { LocationReading } from '../src/phone/Phone';

export type Reading = Omit<LocationReading, 'time'>;
type Point = { east: number; north: number };
type Route = (metres: number) => Point;

const METRES_PER_DEGREE = 111_195;
const START = { latitude: 40, longitude: -3 };
const STANDING = 10; // Seconds before setting off, and after arriving

/** In metres a second. */
export const STROLLING = 1.1;
export const WALKING = 1.4;
export const JOGGING = 2.7;
export const RUNNING = 4.2;

/**
 * The errors a phone makes, in metres. Each reading is wrong in nearly the same way as the one
 * before it, which is what makes real GPS hard: averaging a few readings hardly helps.
 */
interface Quality {
  /** What the phone claims. */
  accuracy: number;
  /** Error that changes over about a minute. */
  drift: number;
  /** Error that swings to and fro over about ten seconds. */
  wobble: number;
  /** Error that is new in every reading. */
  jitter: number;
  speedError: number;
  /** Whether the position keeps still while the phone does, as many phones make sure of. */
  settles?: boolean;
}

export const openSky: Quality = { accuracy: 4, drift: 2, wobble: 0.4, jitter: 0.5, speedError: 0.1 };
export const amongTrees: Quality = { accuracy: 8, drift: 4, wobble: 1, jitter: 1.5, speedError: 0.25 };
/**
 * A phone in a pocket, sure of itself but swinging from side to side. Made to err as the owner's
 * phone did: 581 m on a 550 m walk at a claimed accuracy of 2 m, but 558 m by speed alone.
 */
export const inPocket: Quality = { accuracy: 2, drift: 2, wobble: 2.4, jitter: 0.3, speedError: 0.15, settles: true };

interface Trip {
  route: Route;
  metres: number;
  quality: Quality;
  pace?: number;
  /** Stands still for this many seconds, each time this many metres are done. */
  stops?: { every: number; seconds: number };
  /** Another number gives other errors. */
  seed?: number;
}

/** One reading a second along a route, with the errors a real phone makes. Always the same ones. */
export function record({ route, metres, quality, pace = WALKING, stops, seed }: Trip): Reading[] {
  const truth: (Point & { speed: number })[] = [];
  const stand = (at: number, seconds: number) => {
    for (let second = 0; second < seconds; second++) truth.push({ ...route(at), speed: 0 });
  };
  stand(0, STANDING);
  let nextStop = stops?.every ?? Infinity;
  for (let walked = 0; walked < metres; walked += pace) {
    if (walked >= nextStop) {
      stand(walked, stops!.seconds);
      nextStop += stops!.every;
    }
    truth.push({ ...route(walked), speed: Math.min(pace, metres - walked) });
  }
  stand(metres, STANDING);
  return withErrors(truth, quality, seed);
}

/** A phone that never moves. */
export const standStill = (seconds: number, quality: Quality, seed?: number) =>
  withErrors(Array.from({ length: seconds }, () => ({ east: 0, north: 0, speed: 0 })), quality, seed);

function withErrors(truth: (Point & { speed: number })[], quality: Quality, seed = 7): Reading[] {
  const random = repeatableRandom(seed);
  const errors = [
    changingOver(40, quality.drift, random), changingOver(40, quality.drift, random),
    changingOver(5, quality.wobble, random), changingOver(5, quality.wobble, random),
  ];
  let error = errors.map((next) => next());
  return truth.map(({ east, north, speed }) => {
    if (speed > 0 || !quality.settles) error = errors.map((next) => next());
    const [driftEast, driftNorth, wobbleEast, wobbleNorth] = error;
    return {
      ...place(
        east + driftEast + wobbleEast + quality.jitter * random(),
        north + driftNorth + wobbleNorth + quality.jitter * random(),
      ),
      accuracy: quality.accuracy,
      speed: Math.hypot(speed + quality.speedError * random(), quality.speedError * random()),
    };
  });
}

/** An error of about this size, that takes about this many seconds to become another one. */
function changingOver(seconds: number, size: number, random: () => number) {
  const keep = Math.exp(-1 / seconds);
  let error = size * random();
  return () => (error = keep * error + Math.sqrt(1 - keep ** 2) * size * random());
}

export const straight: Route = (metres) => ({ east: metres, north: 0 });

/** A 400 m running track: two straights of 84.39 m, joined by half circles. */
export const track: Route = (metres) => {
  const STRAIGHT = 84.39;
  const radius = (400 - 2 * STRAIGHT) / (2 * Math.PI);
  const half = Math.floor(metres / 200) % 2;
  const along = metres % 200;
  const angle = Math.max(0, along - STRAIGHT) / radius;
  const east = Math.min(along, STRAIGHT) - STRAIGHT / 2 + radius * Math.sin(angle);
  const north = -radius * Math.cos(angle);
  return half ? { east: -east, north: -north } : { east, north };
};

/** Round a block of 90 by 60 metres, with four square corners. */
export const roundTheBlock: Route = (metres) => {
  const along = metres % 300;
  if (along < 90) return { east: along, north: 0 };
  if (along < 150) return { east: 90, north: along - 90 };
  if (along < 240) return { east: 240 - along, north: 60 };
  return { east: 0, north: 300 - along };
};

/** Up and down the same 50 metres. */
export const upAndDown: Route = (metres) => {
  const along = metres % 100;
  return { east: along < 50 ? along : 100 - along, north: 0 };
};

export const place = (east: number, north: number) => ({
  latitude: START.latitude + north / METRES_PER_DEGREE,
  longitude: START.longitude + east / (METRES_PER_DEGREE * Math.cos((START.latitude * Math.PI) / 180)),
});

/** Normally distributed numbers around 0, the same ones every time. */
function repeatableRandom(seed: number) {
  const next = () => (seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32) / 2 ** 32;
  return () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
}
