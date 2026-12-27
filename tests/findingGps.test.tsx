import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { done, go, gpsRun, progress, QUARTER_MILE, running, TWO_MINUTES } from './gps';
import { doAction, openApp, tap } from './openApp';
import { amongTrees, place, standStill } from './routes';
import { exercise, isDoing, passTime, PLANK, PUSH_UPS, rest, shows, start, unlock } from './sessions';

const measured = (phone: FakePhone, item: number) => progress(phone).items[item].result;
const isMissing = (text: string | RegExp) => expect(screen.queryByText(text)).toBeNull();
const SEARCHING = /Finding GPS/;

describe('Before a run', () => {
  test('location is read during the Rest right before it, and in no other part', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, rest(9, 60), PLANK]);
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 5);
    isDoing('Push-ups');
    expect(phone.isUsingLocation()).toBe(false);
    await tap('Complete exercise');
    isDoing('Rest');
    expect(phone.isUsingLocation()).toBe(true);
    await passTime(phone, 30);
    isDoing('Run');
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(20));
    await tap('Complete exercise');
    isDoing('Ready when you are');
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 1);
    await tap("I'm ready");
    isDoing('Rest');
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 60);
    isDoing('Plank');
    expect(phone.isUsingLocation()).toBe(false);
  });

  test('a position found in the starting countdown makes the very first metres count', async () => {
    const { phone } = await start([QUARTER_MILE, PLANK]);
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(3)); // At 8 metres when the run starts
    isDoing('Run');
    isMissing(SEARCHING);
    shows('0.00');
    await go(phone, running(50, 12));
    await tap('Complete exercise');
    expect(measured(phone, 0)).toEqual({ sets: [{ distance: expect.closeTo(200, 1), time: 50 }], weight: null });
  });

  test('walking around in the Rest is not counted, also with the phone locked', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    phone.lock();
    await go(phone, running(30)); // At 116 metres when the run starts
    await go(phone, running(25, 120));
    await unlock(phone);
    isDoing('Run');
    await tap('Complete exercise');
    expect(measured(phone, 2)).toEqual({ sets: [{ distance: expect.closeTo(100, 1), time: 25 }], weight: null });
  });

  test.each([['with', 4, 0.1], ['without', null, 3]])(
    'a run that starts between two readings counts from its start, %s speed from the phone', async (_, speed, within) => {
      const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, PLANK]);
      await passTime(phone, 5);
      await tap('Complete exercise');
      const readings = running(60).map((reading) => ({ ...reading, speed }));
      await go(phone, readings.slice(0, 10)); // At 36 metres, and 2 more until the start
      await passTime(phone, 0.5);
      await tap('Skip rest');
      await act(async () => {
        phone.passTime(0.5);
        phone.reportLocation(readings[10]);
      });
      await go(phone, readings.slice(11, 41)); // At 160 metres
      await tap('Complete exercise');
      const [{ distance, time }] = measured(phone, 2).sets;
      expect(Math.abs(distance - 122)).toBeLessThan(within);
      expect(time).toBe(30.5);
    },
  );

  test('if the signal is lost for a moment around the start, only the way after the start counts', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 18), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(10)); // At 36 metres, and at 68 when the run starts 8 seconds later
    await passTime(phone, 8);
    await passTime(phone, 3);
    await go(phone, running(26, 84));
    await tap('Complete exercise');
    expect(measured(phone, 2)).toEqual({ sets: [{ distance: expect.closeTo(116, 0), time: 29 }], weight: null });
  });

  test('standing still through the Rest and the start adds nothing', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), TWO_MINUTES, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, standStill(150, amongTrees));
    isDoing('Ready when you are');
    expect(measured(phone, 2).sets).toEqual([{ time: 120 }]);
  });

  test('without a Rest, location is read during the last Set of the Exercise before it', async () => {
    const twoSets = exercise(2, 1, { type: 'reps', amount: 10, sets: 2 }, 30);
    const { phone } = await start([twoSets, QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete set');
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 30);
    isDoing('Push-ups');
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(10));
    await tap('Complete exercise');
    await go(phone, running(20, 40));
    await tap('Complete exercise');
    expect(measured(phone, 1).sets).toEqual([{ distance: expect.closeTo(80, 1), time: 20 }]);
  });

  test('after another run, location is read while waiting for the user to be ready', async () => {
    const { phone } = await start([QUARTER_MILE, gpsRun(4, { type: 'distance', amount: 5000 }), PLANK]);
    await passTime(phone, 3);
    await go(phone, running(20));
    await tap('Complete exercise');
    isDoing('Ready when you are');
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(30, 80)); // Walking back
    await tap("I'm ready");
    await go(phone, running(25, 200));
    await tap('Complete exercise');
    expect(measured(phone, 0).sets).toEqual([{ distance: expect.closeTo(76, 1), time: 20 }]);
    expect(measured(phone, 1).sets).toEqual([{ distance: expect.closeTo(100, 1), time: 25 }]);
  });

  test('Sets without a Rest between them are measured without a gap', async () => {
    const { phone } = await start([gpsRun(3, { type: 'time', amount: 30, sets: 2 }, 0), PLANK]);
    await go(phone, running(63)); // At 8 metres when the first starts
    isDoing('Ready when you are');
    expect(measured(phone, 0).sets).toEqual([
      { distance: expect.closeTo(116, 1), time: 30 }, // The second starts before its first reading
      { distance: expect.closeTo(116, 1), time: 30 },
    ]);
  });

  test('pausing the Rest stops location, and resuming starts it again', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(10));
    await tap('Pause');
    expect(phone.isUsingLocation()).toBe(false);
    await go(phone, running(60, 40));
    await tap('Resume');
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(20, 1000));
    isDoing('Run');
    await go(phone, running(25, 1080));
    await tap('Complete exercise');
    expect(measured(phone, 2).sets).toEqual([{ distance: expect.closeTo(100, 1), time: 25 }]);
  });

  test('putting another item before it stops location, and putting it back starts it again', async () => {
    const { phone } = await start([QUARTER_MILE, PLANK, PUSH_UPS]);
    expect(phone.isUsingLocation()).toBe(true);
    await tap('Reorder');
    await doAction('Plank, 1 minute, 1 set', 'moveUp');
    expect(phone.isUsingLocation()).toBe(false);
    await doAction('Plank, 1 minute, 1 set', 'moveDown');
    expect(phone.isUsingLocation()).toBe(true);
    await doAction('Plank, 1 minute, 1 set', 'moveUp');
    await tap('Done');
    await passTime(phone, 3);
    isDoing('Plank');
    expect(phone.isUsingLocation()).toBe(true); // The run is right after it now
  });

  test('skipping what comes before it, or the run itself, starts and stops location', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), PLANK, rest(9, 30), QUARTER_MILE, exercise(5, 4, { type: 'reps', amount: 8 })]);
    await passTime(phone, 5);
    await tap('Skip'); // Takes its Rest along
    isDoing('Plank');
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 61);
    isDoing('Rest');
    expect(phone.isUsingLocation()).toBe(true);
    await tap('Skip rest');
    isDoing('Run');
    expect(phone.isUsingLocation()).toBe(true);
    await passTime(phone, 1);
    await tap('Skip');
    isDoing('TRX rows');
    expect(phone.isUsingLocation()).toBe(false);
  });

  test('ending early during the Rest stops location', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(10));
    await tap('End early');
    await tap('End workout');
    expect(phone.isUsingLocation()).toBe(false);
    expect(done(phone).items[2].result.sets).toEqual([]);
  });

  test('if the app dies in the Rest, location is read again once the Rest goes on', async () => {
    const { phone, app } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(10));
    const stored = phone.storage.read();
    await app.close();
    expect(phone.isUsingLocation()).toBe(false);
    const again = fakePhone({ now: '2026-12-24T10:00', stored });
    await openApp(again);
    expect(again.isUsingLocation()).toBe(false);
    await tap('Carry on');
    expect(again.isUsingLocation()).toBe(false);
    await passTime(again, 1);
    await tap('Resume');
    isDoing('Rest');
    expect(again.isUsingLocation()).toBe(true);
    await go(again, running(20, 5000));
    isDoing('Run');
    await go(again, running(25, 5080));
    await tap('Complete exercise');
    expect(measured(again, 2).sets).toEqual([{ distance: expect.closeTo(100, 1), time: 25 }]);
  });
});

describe('A first position that comes late', () => {
  const NOTE = "Finding GPS. Distance counts once it's found. Be outside, with Location on.";

  test.each([
    ['though there was a Rest to find it in', (phone: FakePhone) => passTime(phone, 29)],
    ['because the Rest was skipped', () => tap('Skip rest')],
  ])('%s, leaves out the metres before it, and says so', async (_, endRest) => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await endRest(phone);
    isDoing('Run');
    await passTime(phone, 7);
    shows(NOTE);
    shows('0.00');
    await go(phone, running(26, 32)); // Found after 8 seconds, so 100 metres were measured
    isMissing(NOTE);
    await tap('Complete exercise');
    expect(measured(phone, 2)).toEqual({
      sets: [{ distance: expect.closeTo(100, 1), time: 33 }], weight: null, mayBeOff: true,
    });
    shows('GPS was weak. Check the distance');
  });

  test('by a moment only is not worth a warning', async () => {
    const { phone } = await start([QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    shows(NOTE);
    await go(phone, running(26));
    await tap('Complete exercise');
    expect(measured(phone, 0)).toEqual({ sets: [{ distance: expect.closeTo(100, 1), time: 28 }], weight: null });
  });

  test('is noticed with the phone locked', async () => {
    const { phone } = await start([TWO_MINUTES, PLANK]);
    phone.lock();
    await passTime(phone, 3 + 20);
    await go(phone, running(99));
    await passTime(phone, 1);
    expect(measured(phone, 0)).toEqual({
      sets: [{ distance: expect.closeTo(392, 1), time: 120 }], weight: null, mayBeOff: true,
    });
  });

  test('may also follow one that was lost long before the run started', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 60), QUARTER_MILE, PLANK]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(20)); // Then 40 seconds without any
    await passTime(phone, 40);
    isDoing('Run');
    await passTime(phone, 5);
    shows(NOTE);
    await go(phone, running(26, 1000));
    await tap('Complete exercise');
    expect(measured(phone, 2)).toEqual({
      sets: [{ distance: expect.closeTo(100, 1), time: 31 }], weight: null, mayBeOff: true,
    });
  });
});

test('a first position that was wrong, right before a run, adds no distance to it', async () => {
  const { phone } = await start([QUARTER_MILE, PLANK]);
  await go(phone, [{ ...place(0, 2000), accuracy: 3, speed: 0 }, ...running(33)]); // At 4 metres when it starts
  await tap('Complete exercise');
  const [{ distance }] = measured(phone, 0).sets;
  expect(distance).toBeGreaterThanOrEqual(116);
  expect(distance).toBeLessThanOrEqual(124);
});
