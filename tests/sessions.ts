import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { openApp, tap } from './openApp';

const library = [
  { id: 1, name: 'Push-ups', description: '', category: 'Chest', trackingTypes: ['reps'] },
  { id: 2, name: 'Plank', description: '', category: 'Abdomen', trackingTypes: ['time'] },
  { id: 3, name: 'Run', description: '', category: 'Cardio', trackingTypes: ['distance', 'time'] },
  { id: 4, name: 'TRX rows', description: '', category: 'Arms', trackingTypes: ['reps'] },
];

export const exercise = (id: number, exerciseId: number, target: object, restBetweenSets = 60) => ({
  id,
  kind: 'exercise',
  exerciseId,
  target: { sets: 1, weight: null, ...target },
  restBetweenSets,
  gps: false,
});
export const rest = (id: number, seconds: number) => ({ id, kind: 'rest', seconds });

export const PLANK = exercise(1, 2, { type: 'time', amount: 60 });
export const PUSH_UPS = exercise(2, 1, { type: 'reps', amount: 10 });
export const RUN = exercise(3, 3, { type: 'distance', amount: 1609.344 });

/** What the app stored, with this planned for the 24th. */
export const planned = (...items: object[]) =>
  JSON.stringify({
    version: 10,
    welcomeDismissed: true,
    exercises: library,
    nextExerciseId: 5,
    deletedExercises: [],
    workouts: { '2026-12-24': { time: null, items } },
    nextItemId: 50,
    settings: {
      units: { distance: 'miles', weight: 'pounds' },
      weekStart: 1,
      defaultRest: 60,
      automaticRests: true,
      streakRules: [{ from: null, rule: 'every-other-day' }],
    },
    sessions: {},
    sessionInProgress: null,
  });

export const passTime = (phone: FakePhone, seconds: number) => act(async () => phone.passTime(seconds));
export const unlock = (phone: FakePhone) => act(async () => phone.unlock());

/** Opens the app at nine with these items planned, and starts the Workout. */
export async function start(items: object[], options: Parameters<typeof fakePhone>[0] = {}) {
  const phone = fakePhone({ now: '2026-12-24T09:00', stored: planned(...items), ...options });
  const app = await openApp(phone);
  await tap('Start workout');
  return { phone, app };
}

export const isDoing = (name: string) => expect(screen.getByRole('header', { name })).toBeVisible();
export const shows = (text: string | RegExp) => expect(screen.getByText(text)).toBeVisible();
export const saved = (phone: FakePhone) => JSON.parse(phone.storage.read()!);
