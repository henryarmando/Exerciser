import { screen } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { choose, openApp, openTab, tap } from './openApp';
import { exercise, passTime, planned, PLANK, PUSH_UPS, rest, shows, start } from './sessions';

/** As long as a name can be: 60 letters. */
const LONG = 'Single-arm dumbbell Romanian deadlifts with a slow lowering!';

/** A phone on which push-ups have the longest name there can be. */
function phoneWithLongName(...items: object[]) {
  const stored = JSON.parse(planned(...items));
  stored.exercises[0].name = LONG;
  return fakePhone({ now: '2026-12-24T09:00', stored: JSON.stringify(stored) });
}

/** Whether a screen reader says it by itself, as soon as it changes. */
const isAnnounced = (text: string | RegExp) => {
  let element: ReturnType<typeof screen.getByText> | null = screen.getByText(text);
  while (element && !element.props.accessibilityLiveRegion) element = element.parent;
  return ['polite', 'assertive'].includes(element?.props.accessibilityLiveRegion);
};

describe('The longest name there can be', () => {
  test('is not cut short in the plan', async () => {
    await openApp(phoneWithLongName(PUSH_UPS, rest(9, 30), PLANK));
    expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();
  });

  test('is not cut short during a Session, and names the button that corrects it', async () => {
    const phone = phoneWithLongName(PUSH_UPS, rest(9, 30), PLANK);
    await openApp(phone);
    await tap('Start workout');
    await passTime(phone, 3);
    expect(screen.getByRole('header', { name: LONG }).props.numberOfLines).toBeUndefined();

    await passTime(phone, 1);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap(`Correct s${LONG.slice(1)}`);
    expect(screen.getByRole('header', { name: LONG })).toBeVisible();
  });
});

describe('A screen reader', () => {
  test('is told what a form still needs, without having to look for it', async () => {
    await openApp(fakePhone());
    await openTab('Exercises');
    await tap('New exercise');
    await tap('Save');
    expect(isAnnounced('To save, add a name, a category and a way to track it.')).toBe(true);
  });

  test('is told of each part of a Session and of a pause, but not of every second of a run', async () => {
    const run = { ...exercise(3, 3, { type: 'distance', amount: 1609.344 }), gps: true };
    const { phone } = await start([PLANK, run]);
    await passTime(phone, 3);
    expect(isAnnounced('Plank')).toBe(true);
    expect(isAnnounced('left of 1:00')).toBe(true);

    await passTime(phone, 65);
    expect(isAnnounced('Run')).toBe(true);
    expect(isAnnounced('miles in 0:05')).toBe(false);
    await tap('Pause');
    expect(isAnnounced('Paused')).toBe(true);
  });
});

describe('Someone new', () => {
  test('is told how to begin, until something was planned', async () => {
    const howToBegin = /^Add an exercise to plan your first workout/;
    const app = await openApp(fakePhone({ now: '2026-12-24T09:00' }));
    shows(howToBegin);
    await app.close();

    // Planned yesterday, and nothing today
    await openApp(fakePhone({ now: '2026-12-25T09:00', stored: planned(PLANK) }));
    shows('Nothing planned today');
    expect(screen.queryByText(howToBegin)).toBeNull();
  });
});

test('Reports lists the latest Workouts Ended Early, and all of them when asked', async () => {
  const endedEarly = (date: number) => {
    const day = `2026-12-0${date}`;
    const items = [{ ...PLANK, name: 'Plank', category: 'Abdomen', skipped: false, result: { sets: [], weight: null } }];
    return [day, { day, startedAt: 0, duration: 60, endedEarly: { reason: `Reason ${date}` }, handLogged: false, items }];
  };
  const sessions = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(endedEarly));
  const stored = JSON.stringify({ ...JSON.parse(planned()), sessions });
  await openApp(fakePhone({ now: '2026-12-24T09:00', stored }));
  await openTab('Reports');
  await choose('radio', 'Month');

  const reasons = () => screen.getAllByText(/^Reason/).map((each) => each.props.children);
  expect(reasons()).toEqual(['Reason 7', 'Reason 6', 'Reason 5', 'Reason 4', 'Reason 3']);
  await tap('Show all 7');
  expect(reasons()).toHaveLength(7);
});
