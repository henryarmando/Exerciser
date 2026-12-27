import { act } from '@testing-library/react-native';

import type { FakePhone } from './fakePhone';
import { place, type Reading } from './routes';
import { exercise, saved } from './sessions';

export const DAY = '2026-12-24';
export const gpsRun = (id: number, target: object, restBetweenSets?: number) => ({ ...exercise(id, 3, target, restBetweenSets), gps: true });
export const QUARTER_MILE = gpsRun(3, { type: 'distance', amount: 402.336 });
export const TWO_MINUTES = gpsRun(3, { type: 'time', amount: 120 });
export const FAR = gpsRun(3, { type: 'distance', amount: 20_000 });

/** Running east at exactly 4 metres a second, from this many metres on. One reading a second. */
export const running = (seconds: number, from = 0): Reading[] =>
  Array.from({ length: seconds }, (_, second) => ({ ...place(from + 4 * second, 0), accuracy: 3, speed: 4 }));

/** Lets a second pass before each reading. A null is a second without any. */
export const go = (phone: FakePhone, readings: (Reading | null)[]) =>
  act(async () => {
    for (const reading of readings) {
      phone.passTime(1);
      if (reading) phone.reportLocation(reading);
    }
  });

export const done = (phone: FakePhone) => saved(phone).sessions[DAY]?.[0];
export const progress = (phone: FakePhone) => saved(phone).sessionInProgress;
