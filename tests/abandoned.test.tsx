import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { FAR, go, gpsRun, running } from './gps';
import { openApp, openTab, tap } from './openApp';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, shows, start, unlock } from './sessions';

const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));
const isMissing = (name: string) => expect(screen.queryByRole('button', { name })).toBeNull();

/** Leaves the finish screen, and shows what the calendar has for the 24th. */
async function openDay(phone: FakePhone) {
  await passTime(phone, 1);
  await tap('Done');
  await openTab('Calendar');
  await tap('Thursday 24 December, ended early');
}

describe('A Session nobody came back to', () => {
  test('ends once its day is over, with the phone locked, up to the moment it was paused', async () => {
    const { phone } = await start([PUSH_UPS, PLANK]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await passTime(phone, 20);
    await tap('Pause');
    phone.lock();
    await moveTo(phone, '2026-12-24T23:59');
    expect(phone.notification()).toBe('Plank, paused');
    const heard = phone.heard.length;
    await moveTo(phone, '2026-12-25T00:00');
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);
    expect(phone.heard).toHaveLength(heard);

    await moveTo(phone, '2026-12-25T08:00');
    await unlock(phone);
    isDoing('Good call');
    shows('Ended early, 1 of 2 exercises done');
    shows('0:30');
    await openDay(phone);
    expect(screen.getByLabelText('Actual duration, 30 seconds')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, Not done' })).toBeVisible();
  });

  test('makes room for the Workout of the new day', async () => {
    const stored = JSON.parse(planned(PUSH_UPS));
    stored.workouts['2026-12-25'] = { time: null, items: [PLANK] };
    const phone = fakePhone({ now: '2026-12-24T18:00', stored: JSON.stringify(stored) });
    await openApp(phone);
    await tap('Start workout');
    await moveTo(phone, '2026-12-25T07:00');
    isDoing('Maybe another time');
    await passTime(phone, 1);
    await tap('Done');
    isMissing('Return to workout');
    await tap('Start workout');
    await passTime(phone, 63);
    isDoing('Workout complete');
  });

  test('after midnight, goes on until nothing has happened for an hour', async () => {
    const { phone } = await start([PUSH_UPS, exercise(6, 4, { type: 'reps', amount: 8 })], { now: '2026-12-24T23:50' });
    await moveTo(phone, '2026-12-25T00:10');
    await tap('Complete exercise');
    await moveTo(phone, '2026-12-25T01:09');
    isDoing('TRX rows');
    await tap('Correct push-ups'); // Any tap says that somebody is there
    await tap('Save');
    await moveTo(phone, '2026-12-25T02:08');
    isDoing('TRX rows');
    await moveTo(phone, '2026-12-25T02:09');
    isDoing('Good call');
    shows('1:19:00');
  });

  test('ends while it waits after a run too', async () => {
    const { phone } = await start([gpsRun(3, { type: 'time', amount: 120 }), PLANK], { now: '2026-12-24T22:00' });
    await go(phone, running(123));
    isDoing('Ready when you are');
    phone.lock();
    await moveTo(phone, '2026-12-25T07:00');
    await unlock(phone);
    isDoing('Good call');
    shows('2:03');
  });

  test('is no longer than its last timer if the phone slept and woke late, and makes no sound then', async () => {
    const { phone } = await start([PLANK, rest(9, 30), PUSH_UPS], { now: '2026-12-24T22:00', stopsLockedApps: true });
    await passTime(phone, 4);
    phone.lock();
    await moveTo(phone, '2026-12-25T07:00');
    const heard = phone.heard.length;
    await unlock(phone);
    isDoing('Good call');
    shows('Ended early, 1 of 2 exercises done');
    shows('1:33'); // 3 + 60 + 30
    expect(phone.heard).toHaveLength(heard);
  });

  test('is measured the same way if the app was closed in the meantime', async () => {
    const { phone, app } = await start([PUSH_UPS, exercise(6, 4, { type: 'reps', amount: 8 })]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await moveTo(phone, '2026-12-24T15:00');
    const stored = phone.storage.read();
    await app.close();
    await openApp(fakePhone({ now: '2026-12-25T08:00', stored }));
    await openTab('Calendar');
    await tap('Thursday 24 December, ended early');
    expect(screen.getByLabelText('Actual duration, 10 seconds')).toBeVisible();
  });
});

describe('A Session that runs past midnight', () => {
  test('goes on while a timer runs, however long, and an hour after', async () => {
    const { phone } = await start([exercise(1, 2, { type: 'time', amount: 7200 }), PUSH_UPS], { now: '2026-12-24T23:00' });
    phone.lock();
    await moveTo(phone, '2026-12-25T00:59');
    expect(phone.notification()).toBe('Plank 1:03');
    await moveTo(phone, '2026-12-25T02:00');
    expect(phone.notification()).toBe('Push-ups 59:57');
    await unlock(phone);
    await tap('Complete exercise');
    isDoing('Workout complete');
    shows('3:00:00');
  });

  test('goes on while a run covers distance, and an hour after', async () => {
    const { phone } = await start([FAR], { now: '2026-12-24T23:00' });
    await passTime(phone, 3);
    phone.lock();
    await go(phone, running(4500)); // Until 00:15:03
    await moveTo(phone, '2026-12-25T01:15:02');
    expect(phone.notification()).toBe('Run 134:59');
    await moveTo(phone, '2026-12-25T01:15:03');
    expect(phone.notification()).toBeNull();
    await unlock(phone);
    isDoing('Good call');
    shows('1:15:03');
    expect(screen.getByRole('button', { name: /^Run, 11\.18 miles in 75 minutes, not finished/ })).toBeVisible(); // 17,996 metres
  });
});
