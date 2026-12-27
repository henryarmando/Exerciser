import { screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { openApp, pressBack, tap } from './openApp';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, RUN, saved, shows, start, unlock } from './sessions';

const DAY = '2026-12-24';
const OFFER = 'Carry on with your workout?';
type App = Awaited<ReturnType<typeof start>>;

/** Android closes the app without a word. Later it is opened again, on a phone that has restarted. */
async function reopen({ phone, app }: App, now: string): Promise<App> {
  const stored = phone.storage.read();
  await app.close();
  const restarted = fakePhone({ now, stored });
  return { phone: restarted, app: await openApp(restarted) };
}

const TWO_SETS = exercise(6, 4, { type: 'reps', amount: 8, sets: 2 }, 20);
const isNotAsked = () => expect(screen.queryByRole('header', { name: OFFER })).toBeNull();
const session = (phone: FakePhone, day = DAY) => saved(phone).sessions[day];

test('a Session cut off by a restart is offered, and carries on paused at the same item', async () => {
  const first = await start([PUSH_UPS, rest(9, 30), PLANK, RUN]);
  await passTime(first.phone, 13);
  await tap('Complete exercise');
  await passTime(first.phone, 30 + 40); // 40 seconds into the Plank

  const { phone } = await reopen(first, '2026-12-24T18:00');
  isDoing(OFFER);
  shows('Plank');
  shows('0:20 left');
  shows('2 of 3 exercises');
  expect(phone.notification()).toBeNull();
  await tap('Carry on');

  isDoing('Plank');
  shows('Paused');
  shows('0:20');
  expect(phone.notification()).toBe('Plank, paused');
  expect(phone.isScreenKeptOn()).toBe(true);
  await passTime(phone, 100);
  expect(phone.heard).toEqual([]);
  await tap('Resume');
  expect(phone.notification()).toBe('Plank 0:20');
  await passTime(phone, 20);
  expect(phone.heard).toEqual([
    '18:01:57 countdown', '18:01:58 countdown', '18:01:59 countdown', '18:02:00 exerciseComplete',
  ]);
  await passTime(phone, 5);
  await tap('Complete exercise');

  isDoing('Workout complete');
  shows('3 exercises done');
  expect(session(phone)).toMatchObject({
    startedAt: new Date('2026-12-24T09:00').getTime(),
    duration: 108, // 13 + 30 + 40 before, and 20 + 5 after
    endedEarly: null,
    items: [
      { result: { sets: [{ reps: 10 }] } },
      {},
      { result: { sets: [{ time: 60 }] } },
      { result: { sets: [{ distance: 1609.344 }] } },
    ],
  });
  await passTime(phone, 1);
  await tap('Done');
  shows('Thursday');
});

test('at most the last ten seconds are counted again', async () => {
  const first = await start([PLANK]);
  await passTime(first.phone, 3 + 28.5);
  await reopen(first, '2026-12-24T09:01');
  shows('0:40 left'); // Really 31.5 seconds, but last saved 20 seconds into the Plank
});

test.each([
  ['the same day, before the Session began', '2026-12-24T07:00'],
  ['the day before', '2026-12-23T12:00'],
])("a phone whose time has gone back to %s changes nothing", async (_, now) => {
  const first = await start([PLANK, PUSH_UPS]);
  await passTime(first.phone, 3 + 40);
  const { phone } = await reopen(first, now);
  await tap('Carry on');
  shows('0:20');
  await passTime(phone, 50);
  await tap('Resume');
  await passTime(phone, 20 + 5);
  await tap('Complete exercise');
  isDoing('Workout complete');
  expect(session(phone).duration).toBe(68); // 3 + 60 + 5
});

test('it can be interrupted again and again, before and after carrying on', async () => {
  const first = await start([TWO_SETS, PLANK]);
  await passTime(first.phone, 10);
  await tap('Complete set');
  await passTime(first.phone, 5);
  await tap('Pause');
  await passTime(first.phone, 300);
  await tap('Add 15 seconds');

  const second = await reopen(first, '2026-12-24T10:00');
  shows('Rest');
  shows('TRX rows, set 1 of 2 done');
  shows('0:30 left');
  const third = await reopen(second, '2026-12-24T11:00');
  await tap('Carry on');
  await passTime(third.phone, 100);
  const { phone } = await reopen(third, '2026-12-24T12:00');
  shows('0:30 left');
  await tap('Carry on');
  await passTime(phone, 1);
  await tap('Resume');
  await passTime(phone, 30 + 5);
  await tap('Complete exercise');
  await passTime(phone, 60);
  isDoing('Workout complete');
  expect(session(phone).duration).toBe(110); // 10 + 5, and 30 + 5 + 60
});

test('a phone locked while it asks about notifications still offers the Session', async () => {
  const first = await start([PLANK]);
  await passTime(first.phone, 23);
  const { phone } = await reopen(first, '2026-12-24T10:00');
  const { requestNotificationAccess } = phone.whileLocked;
  phone.whileLocked.requestNotificationAccess = async () => {
    phone.lock();
    return true;
  };
  await tap('Carry on');
  await unlock(phone);
  isDoing(OFFER);
  phone.whileLocked.requestNotificationAccess = requestNotificationAccess;
  await tap('Carry on');
  shows('Paused');
  shows('0:40');
});

describe('Declining', () => {
  test('saves the Session as Ended Early, with everything that was done', async () => {
    const first = await start([PUSH_UPS, TWO_SETS, PLANK]);
    await passTime(first.phone, 10);
    await tap('Complete exercise');
    await passTime(first.phone, 10);
    await tap('Complete set');
    const { phone } = await reopen(first, '2026-12-24T18:00');
    await tap('End workout');

    isDoing('Good call');
    shows('Ended early, 1 of 3 exercises done');
    shows('0:20');
    expect(phone.heard).toEqual([]);
    expect(phone.isScreenKeptOn()).toBe(false);
    expect(saved(phone).sessionInProgress).toBeNull();
    expect(session(phone)).toMatchObject({
      duration: 20,
      endedEarly: { reason: null },
      items: [
        { result: { sets: [{ reps: 10 }] }, skipped: false },
        { result: { sets: [{ reps: 8 }] }, skipped: false },
        { result: { sets: [] }, skipped: false },
      ],
    });
    await tap('Done'); // The second of a double tap
    isDoing('Good call');
    await passTime(phone, 1);
    await tap('Done');
    shows("You ended today's workout early, after 20 seconds. What you did still counts.");
  });

  test('with nothing done leaves today free to start again', async () => {
    const first = await start([PLANK]);
    await passTime(first.phone, 23);
    const { phone } = await reopen(first, '2026-12-24T18:00');
    await tap('End workout');
    isDoing('Maybe another time');
    await passTime(phone, 1);
    await tap('Done');
    await tap('Start workout');
    await passTime(phone, 63);
    expect(session(phone)).toMatchObject({ duration: 63, endedEarly: null });
  });
});

describe('Once its day is over', () => {
  test('it is saved as Ended Early on its own day, without asking', async () => {
    const first = await start([PUSH_UPS, PLANK]);
    await passTime(first.phone, 10);
    await tap('Complete exercise');
    await passTime(first.phone, 20);
    const { phone } = await reopen(first, '2026-12-27T08:00');
    isNotAsked();
    shows('Sunday');
    expect(saved(phone).sessionInProgress).toBeNull();
    expect(Object.keys(saved(phone).sessions)).toEqual([DAY]);
    expect(session(phone)).toMatchObject({
      duration: 30,
      endedEarly: { reason: null },
      items: [{ result: { sets: [{ reps: 10 }] } }, { result: { sets: [] }, skipped: false }],
    });
  });

  test('it is saved the same way if midnight passes while it is offered', async () => {
    const first = await start([PUSH_UPS, PLANK]);
    await passTime(first.phone, 10);
    await tap('Complete exercise');
    const { phone } = await reopen(first, '2026-12-24T23:59');
    await passTime(phone, 59);
    isDoing(OFFER);
    await passTime(phone, 1);
    isNotAsked();
    shows('Friday');
    expect(session(phone)).toMatchObject({ duration: 10, endedEarly: { reason: null } });
  });

  test('one of which nothing was done is kept too, as Ended Early', async () => {
    const first = await start([PLANK]);
    const { phone } = await reopen(first, '2026-12-25T08:00');
    isNotAsked();
    expect(session(phone)).toMatchObject({ duration: 0, endedEarly: { reason: null } });
  });

  test('one that was carried on with is not cut off', async () => {
    const first = await start([PLANK, PUSH_UPS]);
    await passTime(first.phone, 23);
    const { phone } = await reopen(first, '2026-12-24T23:59');
    await tap('Carry on');
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 120);
    isDoing('Push-ups');
    await pressBack();
    shows('Friday');
    await tap('Return to workout');
    await tap('Complete exercise');
    isDoing('Workout complete');
    expect(session(phone)).toMatchObject({ duration: 143, endedEarly: null }); // 23 + 120
    expect(Object.keys(saved(phone).sessions)).toEqual([DAY]);
  });
});

describe('If its day already has a Session', () => {
  const done = (sets: object[]) => ({
    day: DAY,
    startedAt: 0,
    duration: 500,
    endedEarly: null,
    items: [{ ...PUSH_UPS, name: 'Push-ups', category: 'Chest', skipped: sets.length === 0, result: { sets, weight: null } }],
  });

  test.each([
    ['one with as much done stays', [{ reps: 10 }], 500],
    ['one with less done makes way', [], 10],
  ])('%s', async (_, sets, duration) => {
    const first = await start([PUSH_UPS, PLANK]);
    await passTime(first.phone, 10);
    await tap('Complete exercise');
    first.phone.storage.write(JSON.stringify({ ...saved(first.phone), sessions: { [DAY]: done(sets) } }));
    const { phone } = await reopen(first, '2026-12-25T08:00');
    expect(session(phone).duration).toBe(duration);
    expect(saved(phone).sessionInProgress).toBeNull();
  });
});

describe('An update of the app during a Session', () => {
  const began = new Date('2026-12-24T08:00').getTime();
  const push = { ...PUSH_UPS, name: 'Push-ups', category: 'Chest', result: { sets: [{ reps: 10 }], weight: null } };
  const plank = { ...PLANK, name: 'Plank', category: 'Abdomen', result: { sets: [], weight: null } };
  /** 13 seconds of push-ups, and 100 seconds of pauses before or during the Plank. */
  const inProgress = {
    day: DAY,
    startedAt: began,
    items: [push, plank],
    part: { kind: 'exercise', item: 1, set: 0, seconds: 60 },
    partStartedAt: began + 113_000,
    pausedAt: null as number | null,
    pausedFor: 100_000,
  };
  const notSkipped = [{ ...push, skipped: false }, { ...plank, skipped: false }];
  const open = async (version: number, sessionInProgress: object) => {
    const stored = JSON.stringify({ ...JSON.parse(planned(PLANK)), version, sessions: {}, sessionInProgress });
    const phone = fakePhone({ now: '2026-12-24T09:00', stored });
    await openApp(phone);
    return phone;
  };

  test.each([
    ['5', 5, inProgress],
    ['6', 6, { ...inProgress, items: notSkipped }],
  ])('keeps one that was running in version %s, from the last moment that is certain', async (_, version, stored) => {
    const phone = await open(version, stored);
    shows('1:00 left');
    await tap('Carry on');
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 60);
    isDoing('Workout complete');
    expect(session(phone)).toMatchObject({ duration: 73, items: [{ result: { sets: [{ reps: 10 }] } }, {}] });
  });

  test('keeps one that was paused exactly', async () => {
    const phone = await open(6, { ...inProgress, items: notSkipped, pausedAt: began + 138_000 });
    shows('0:35 left');
    await tap('End workout');
    expect(session(phone).duration).toBe(38);
  });
});
