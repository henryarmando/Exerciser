import { screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { go, gpsRun, QUARTER_MILE, running, TWO_MINUTES } from './gps';
import { openApp, openTab, tap, type } from './openApp';
import { isDoing, passTime, PLANK, rest, shows, start } from './sessions';

const PLAN = [QUARTER_MILE, rest(9, 60), PLANK];
const button = (name: string | RegExp) => expect(screen.getByRole('button', { name })).toBeVisible();
const says = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();

/** Runs for 51 seconds, of which GPS measures 200 metres. */
async function begin(items: object[]) {
  const started = await start(items);
  await passTime(started.phone, 3);
  await go(started.phone, running(51));
  return started;
}

async function leaveFinish(phone: FakePhone) {
  await passTime(phone, 1);
  await tap('Done');
}

describe('A run ended early before its Target', () => {
  test('keeps what was measured, but is not finished, so the day is no Workout Day', async () => {
    const { phone } = await begin(PLAN);
    await tap('End early');
    await tap('End workout');
    shows('Ended early, 0 of 2 exercises done');
    button('Run, 0.12 miles in 51 seconds, not finished');
    button('Plank, Not done');

    await leaveFinish(phone);
    says('Ready for a new streak. Finish an exercise today to start one.');
    await openTab('Reports');
    says('Workouts done: 0');
    button('Run, 51 seconds, 0.12 miles, 1 set');
    await openTab('Calendar');
    await tap('Thursday 24 December, today, ended early');
    await tap('Run, 0.12 miles in 51 seconds, not finished');
    await type('Miles', '0.25'); // GPS was wrong
    await tap('Save');
    button('Run, 0.25 miles in 51 seconds');
    await tap('Back');
    await openTab('Today');
    says('Streak: 1 workout day');
  });

  test('is not finished either if it was timed', async () => {
    await begin([TWO_MINUTES, PLANK]);
    await tap('End early');
    await tap('End workout');
    button('Run, 0.12 miles in 51 seconds, not finished');
  });

  test('is finished once it counts down at its Target', async () => {
    const { phone } = await start(PLAN);
    await passTime(phone, 3);
    await go(phone, running(103)); // One second after getting there
    await tap('End early');
    await tap('End workout');
    shows('Ended early, 1 of 2 exercises done');
    button('Run, 0.25 miles in 1 minute 43 seconds');
  });

  test('is the same if the app was closed and the user does not carry on', async () => {
    const { phone, app } = await begin(PLAN);
    const stored = phone.storage.read();
    await app.close();
    await openApp(fakePhone({ now: '2026-12-24T10:00', stored }));
    await tap('End workout');
    shows('Ended early, 0 of 2 exercises done');
    button('Run, 0.12 miles in 50 seconds, not finished');
  });
});

describe('A run skipped before its Target', () => {
  test('keeps what was measured, and the Rest is held until the user is back', async () => {
    const { phone } = await begin(PLAN);
    await tap('Skip');
    isDoing('Ready when you are');
    shows('0.12');
    shows('0 of 2 exercises done');
    expect(phone.heard).toHaveLength(3);
    await passTime(phone, 300);
    await tap("I'm ready");
    isDoing('Rest');
    await passTime(phone, 120);
    isDoing('Workout complete');
    shows('1 of 2 exercises done');
    button('Run, 0.12 miles in 51 seconds, not finished');
  });

  test('leaves out its other Sets', async () => {
    const { phone } = await begin([gpsRun(3, { type: 'distance', amount: 100, sets: 4 }, 0), PLANK]);
    await tap('Skip');
    isDoing('Ready when you are');
    await passTime(phone, 1);
    await tap("I'm ready");
    await passTime(phone, 60);
    button('Run, 0.07 miles in 29 seconds, 0.05 miles in 22 seconds, not finished');
  });

  test('is no Workout Day on its own', async () => {
    const { phone } = await begin([QUARTER_MILE]);
    await tap('Skip');
    isDoing('Workout over');
    shows('0 of 1 exercise done');
    expect(phone.heard).toHaveLength(3);
    await leaveFinish(phone);
    says('Ready for a new streak. Finish an exercise today to start one.');
    await openTab('Calendar');
    await tap('Thursday 24 December, today, no exercise finished');
    button('Run, 0.12 miles in 51 seconds, not finished');
  });

  test('is finished once it counts down at its Target', async () => {
    const { phone } = await start([QUARTER_MILE]);
    await passTime(phone, 3);
    await go(phone, running(103));
    await tap('Skip');
    isDoing('Workout complete');
    button('Run, 0.25 miles in 1 minute 43 seconds');
  });

  test('is Skipped if no distance was covered', async () => {
    const { phone } = await start(PLAN);
    await passTime(phone, 30);
    await tap('Skip');
    isDoing('Plank');
    await passTime(phone, 60);
    button('Run, Skipped');
  });
});

test('a run completed by hand is finished, however short', async () => {
  await begin([QUARTER_MILE]);
  await tap('Complete exercise');
  isDoing('Workout complete');
  button('Run, 0.12 miles in 51 seconds');
});
