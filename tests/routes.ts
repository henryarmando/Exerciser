import type { LocationReading } from '../src/phone/Phone';

export type Reading = Omit<LocationReading, 'time'>;
type Point = { east: number; north: number };

const METRES_PER_DEGREE = 111_195;
const START = { latitude: 40, longitude: -3 };
const WALKING = 1.4; // Metres a second
const STANDING = 10; // Seconds before setting off, and after arriving

interface Quality {
  accuracy: number;
  /** Metres of slow drift, the main error of real GPS, and of jitter on top. */
  drift: number;
  jitter: number;
  speedError: number;
}

export const openSky: Quality = { accuracy: 4, drift: 2, jitter: 0.5, speedError: 0.1 };
export const amongTrees: Quality = { accuracy: 8, drift: 4, jitter: 1.5, speedError: 0.25 };

/** One reading a second along a route, with the errors a real phone makes. Always the same ones. */
export function record(positionAt: (metres: number) => Point, metres: number, quality: Quality): Reading[] {
  const seconds = metres / WALKING + 2 * STANDING;
  return readingsFor(seconds, quality, (second) => {
    const walked = Math.min(metres, Math.max(0, second - STANDING) * WALKING);
    return { ...positionAt(walked), speed: second >= STANDING && walked < metres ? WALKING : 0 };
  });
}

/** A phone that never moves. */
export const standStill = (seconds: number, quality: Quality) =>
  readingsFor(seconds, quality, () => ({ east: 0, north: 0, speed: 0 }));

function readingsFor(seconds: number, quality: Quality, truthAt: (second: number) => Point & { speed: number }) {
  const random = repeatableRandom();
  const drift = { east: quality.drift * random(), north: quality.drift * random() };
  const keep = Math.exp(-1 / 40);
  const readings: Reading[] = [];

  for (let second = 0; second <= seconds; second++) {
    drift.east = keep * drift.east + Math.sqrt(1 - keep ** 2) * quality.drift * random();
    drift.north = keep * drift.north + Math.sqrt(1 - keep ** 2) * quality.drift * random();
    const { east, north, speed } = truthAt(second);
    readings.push({
      ...place(east + drift.east + quality.jitter * random(), north + drift.north + quality.jitter * random()),
      accuracy: quality.accuracy,
      speed: Math.hypot(speed + quality.speedError * random(), quality.speedError * random()),
    });
  }
  return readings;
}

export const straight = (metres: number): Point => ({ east: metres, north: 0 });
/** Round a 400 m running track, as a circle. */
export const track = (metres: number): Point => {
  const radius = 400 / (2 * Math.PI);
  return { east: radius * Math.cos(metres / radius), north: radius * Math.sin(metres / radius) };
};

export const place = (east: number, north: number) => ({
  latitude: START.latitude + north / METRES_PER_DEGREE,
  longitude: START.longitude + east / (METRES_PER_DEGREE * Math.cos((START.latitude * Math.PI) / 180)),
});

/** Normally distributed numbers around 0, the same ones every time. */
function repeatableRandom() {
  let seed = 7;
  const next = () => (seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32) / 2 ** 32;
  return () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
}
