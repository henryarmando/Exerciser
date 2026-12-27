import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { DAY, done, FAR, go, gpsRun, progress, QUARTER_MILE, running, TWO_MINUTES } from './gps';
import { choose, openApp, openTab, tap, type } from './openApp';
import { add } from './planning';
import {
  amongTrees, inPocket, JOGGING, openSky, place, record, roundTheBlock, RUNNING, standStill, straight, STROLLING,
  track, upAndDown, type Reading,
} from './routes';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, RUN as BY_HAND, saved, shows, start, unlock } from './sessions';

const isMissing = (text: string | RegExp) => expect(screen.queryByText(text)).toBeNull();
const POOR = /GPS signal is poor/;
const SEARCHING = /Finding GPS/;
const NOTHING_FOUND = 'GPS found no distance. You can add it';

/** Shows the 24th in the calendar, first leaving the finish screen if it shows. */
async function openTodayInCalendar(finished?: FakePhone) {
  if (finished) {
    await passTime(finished, 1);
    await tap('Done');
  }
  await openTab('Calendar');
  await tap('Thursday 24 December, today, completed');
}

describe('A run to a Target distance', () => {
  test('counts down once it gets there, still measuring, and holds the Rest until the user is ready', async () => {
    const { phone } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 3);
    isDoing('Run');
    shows('Next: rest for 60 seconds');
    phone.lock();
    await go(phone, running(51)); // The first reading only says where it starts, so 50 seconds of 4 metres
    await unlock(phone);
    shows('0.12'); // 200 metres is 0.124 miles
    shows('miles in 0:51');
    shows('0.13 miles to go');
    expect(phone.heard).toHaveLength(3);

    phone.lock();
    await go(phone, running(51, 204)); // 404 metres at the last one
    await passTime(phone, 0);
    expect(phone.heard.slice(3)).toEqual(['09:01:45 countdown']);
    await go(phone, running(10, 408));
    expect(phone.heard.slice(3)).toEqual([
      '09:01:45 countdown', '09:01:46 countdown', '09:01:47 countdown', '09:01:48 exerciseComplete',
    ]);
    expect(phone.notification()).toBe('Ready when you are');
    expect(phone.isUsingLocation()).toBe(false);

    await unlock(phone);
    await passTime(phone, 500);
    isDoing('Ready when you are');
    shows('0.26'); // 412 metres, with the 8 of the countdown
    shows('miles in 1:45');
    shows('1 of 2 exercises done');
    shows('Next: rest for 60 seconds');
    expect(phone.heard).toHaveLength(7);
    const [run] = progress(phone).items;
    expect(run.result.sets).toEqual([{ distance: expect.closeTo(412, 1), time: 105 }]);

    await tap("I'm ready");
    isDoing('Rest');
    shows('1:00');
    await passTime(phone, 60);
    isDoing('Plank');
    await passTime(phone, 60);
    expect(done(phone).duration).toBe(735); // 3 + 105 + 507 waiting + 60 + 60
  });

  test('shows what is covered and what remains in kilometres too', async () => {
    const stored = JSON.parse(planned(gpsRun(3, { type: 'distance', amount: 1000 })));
    stored.settings.units.distance = 'kilometres';
    const { phone } = await start([], { stored: JSON.stringify(stored) });
    await passTime(phone, 3);
    await go(phone, running(89));
    shows('0.35'); // 352 metres
    shows('kilometres in 1:29');
    shows('0.65 kilometres to go');
    expect(screen.getByLabelText('0.35 kilometres covered')).toBeVisible();
  });

  test('ends with the Workout sound and no wait if it is the last item', async () => {
    const { phone } = await start([PUSH_UPS, QUARTER_MILE]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    await go(phone, running(110));
    isDoing('Workout complete');
    expect(phone.heard.at(-1)).toBe('09:01:50 workoutComplete');
    expect(screen.getByRole('button', { name: 'Run, 0.26 miles in 1 minute 45 seconds' })).toBeVisible();
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Reports');
    expect(screen.getByLabelText(/^Run, .*1 minute 45 seconds/)).toHaveProp(
      'accessibilityLabel', expect.stringContaining('0.26 miles'), // Adds to the totals of both
    );
  });

  test('waits before the next Exercise even without a Rest between them', async () => {
    const { phone } = await start([QUARTER_MILE, PLANK]);
    await passTime(phone, 3);
    await go(phone, running(105));
    await passTime(phone, 300);
    isDoing('Ready when you are');
    shows('Next: plank, 1 minute');
    expect(screen.queryByRole('button', { name: 'Skip rest' })).toBeNull();
    await tap("I'm ready");
    isDoing('Plank');
    shows('1:00');
  });

  test('rests between its Sets without waiting, so intervals need no hands', async () => {
    const { phone } = await start([
      gpsRun(3, { type: 'distance', amount: 100, sets: 2 }, 30), rest(9, 60), PLANK,
    ]);
    await passTime(phone, 3);
    phone.lock();
    await go(phone, running(29)); // At 100 metres after 26, and 3 more
    expect(phone.notification()).toBe('Rest 0:30');
    await go(phone, running(29, 116)); // Walking about in the Rest
    expect(phone.notification()).toBe('Rest 0:01');
    await go(phone, running(29, 232)); // The next Set starts at the first of these
    expect(phone.notification()).toBe('Ready when you are');
    expect(progress(phone).items[0].result.sets).toEqual([
      { distance: expect.closeTo(108, 1), time: 29 },
      { distance: expect.closeTo(108, 1), time: 28 }, // A second less, as it was known where it started
    ]);
  });

  test('completed by hand before its Target, keeps what was measured', async () => {
    const { phone } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 3);
    await go(phone, running(51));
    await tap('Complete exercise');
    isDoing('Ready when you are');
    expect(progress(phone).items[0].result.sets).toEqual([{ distance: expect.closeTo(200, 1), time: 51 }]);
    await passTime(phone, 1);
    await tap('Skip rest');
    isDoing('Plank');
    expect(progress(phone).items[1].skipped).toBe(true);
  });

  test('ended early, keeps what was measured', async () => {
    const { phone } = await start([QUARTER_MILE, PLANK]);
    await passTime(phone, 3);
    await go(phone, running(51));
    await tap('End early');
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 60);
    await tap('End workout');
    shows('Ended early, 0 of 2 exercises done');
    expect(done(phone).items[0].result.sets).toEqual([{ distance: expect.closeTo(200, 1), time: 51 }]);
  });
});

describe('A timed run', () => {
  test('also records its distance, and holds what follows', async () => {
    const { phone } = await start([TWO_MINUTES, rest(9, 60), PLANK]);
    await passTime(phone, 3);
    await go(phone, running(101));
    shows('0:19');
    shows('0.24 miles so far'); // 400 metres is 0.2486
    await go(phone, running(19, 404));
    isDoing('Ready when you are');
    expect(phone.heard.at(-1)).toBe('09:02:03 exerciseComplete');
    expect(progress(phone).items[0].result.sets).toEqual([{ distance: expect.closeTo(472, 1), time: 120 }]);
  });
});

test('pausing stops the distance, and moving about meanwhile is not counted on resuming', async () => {
  const { phone } = await start([QUARTER_MILE]);
  await passTime(phone, 3);
  await go(phone, running(26));
  await tap('Pause');
  expect(phone.isUsingLocation()).toBe(false);
  await go(phone, running(60, 100));
  await tap('Resume');
  expect(phone.isUsingLocation()).toBe(true);
  await go(phone, running(26, 600));
  await tap('Complete exercise');
  expect(done(phone).items[0].result.sets).toEqual([{ distance: expect.closeTo(200, 1), time: 52 }]);
});

test('pausing during the final countdown resumes it where it was', async () => {
  const { phone } = await start([QUARTER_MILE]);
  await passTime(phone, 3);
  await go(phone, running(103)); // One second after getting there
  await passTime(phone, 0.5);
  await tap('Pause');
  await passTime(phone, 60);
  await tap('Resume');
  await passTime(phone, 1.5);
  isDoing('Workout complete');
  expect(phone.heard.slice(3)).toEqual([
    '09:01:45 countdown', '09:01:46 countdown', '09:02:47 countdown', '09:02:48 workoutComplete',
  ]);
});

describe('Location', () => {
  test('is read only during a run and right before it, and no position is ever stored', async () => {
    const { phone, app } = await start([PUSH_UPS, QUARTER_MILE, rest(9, 60), PLANK]);
    expect(phone.locationRequests).toBe(1);
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 5);
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(5));
    expect(phone.storage.read()).not.toMatch(/latitude|longitude|40\.0|-3\.0|-2\.9/);
    await tap('Complete exercise');
    expect(phone.isUsingLocation()).toBe(true);
    await go(phone, running(20, 20));
    expect(phone.storage.read()).not.toMatch(/latitude|longitude|40\.0|-3\.0|-2\.9/);
    await app.close();
    expect(phone.isUsingLocation()).toBe(false);
    expect(phone.notification()).toBeNull();
  });

  test('is not asked for when no item needs it', async () => {
    const { phone } = await start([PLANK, BY_HAND]);
    expect(phone.locationRequests).toBe(0);
    await passTime(phone, 70);
    expect(phone.isUsingLocation()).toBe(false);
    shows('mile');
    await tap('Complete exercise');
    expect(done(phone).items[1].result.sets).toEqual([{ distance: 1609.344 }]);
  });

  test('refused, everything still works and a run is completed by hand', async () => {
    const { phone } = await start([QUARTER_MILE, rest(9, 60), TWO_MINUTES], { allowsLocation: false });
    await passTime(phone, 13);
    isDoing('Run');
    shows(/Distance isn't measured, because Exerciser can't use your location/);
    shows('0.25');
    await passTime(phone, 90);
    await tap('Complete exercise');
    expect(progress(phone).items[0].result.sets).toEqual([{ distance: 402.336, time: 100 }]);
    await passTime(phone, 1);
    await tap("I'm ready");
    phone.lock();
    await passTime(phone, 60 + 120);
    expect(phone.heard.at(-1)).toBe('09:04:44 workoutComplete');
    expect(done(phone).items[2].result.sets).toEqual([{ time: 120 }]);
  });

  test("taken away since it was given, leaves the run to be completed by hand", async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00', stored: planned(QUARTER_MILE) });
    phone.location.watch = () => {
      throw new Error('Android refuses location without access');
    };
    await openApp(phone);
    await tap('Start workout');
    await passTime(phone, 13);
    shows(/Distance isn't measured/);
    await tap('Complete exercise');
    isDoing('Workout complete');
  });
});

describe('The signal', () => {
  test('is looked for at first, reported when poor, and the distance can be corrected afterwards', async () => {
    const { phone } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 4);
    shows(SEARCHING);
    await go(phone, running(20));
    isMissing(SEARCHING);
    await passTime(phone, 9);
    isMissing(POOR);
    await passTime(phone, 2);
    shows(POOR);
    await go(phone, running(5, 120));
    isMissing(POOR);
    await tap('Complete exercise');
    shows('GPS was weak. Check the distance');

    await tap('Correct run');
    shows('Ready when you are');
    await type('Miles', '0.2');
    await type('Minutes', '2');
    await type('Seconds', '5');
    await tap('Save');
    isMissing('GPS was weak. Check the distance');
    shows('0.2');
    shows('miles in 2:05');
    expect(progress(phone).items[0].result).toEqual({ sets: [{ distance: 321.8688, time: 125 }], weight: null });
  });

  test('that never comes leaves only the time, and the distance to be typed in', async () => {
    const { phone } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 103);
    await tap('Complete exercise');
    isDoing('Ready when you are');
    shows('1:40');
    shows(NOTHING_FOUND);
    await passTime(phone, 1);
    await tap("I'm ready");
    isDoing('Rest');
    shows(NOTHING_FOUND);
    await passTime(phone, 120);
    isDoing('Workout complete');
    shows('2 exercises done');
    await openTodayInCalendar(phone);
    await tap(`Run, 1 minute 40 seconds. ${NOTHING_FOUND}`);
    await type('Miles', '0.3');
    await tap('Save');
    expect(screen.getByRole('button', { name: 'Run, 0.3 miles in 1 minute 40 seconds' })).toBeVisible();
  });

  test('that never comes says so between Sets too, and nothing is added to the totals', async () => {
    const { phone } = await start([gpsRun(3, { type: 'time', amount: 60, sets: 2 }, 30)]);
    await passTime(phone, 3 + 60 + 1);
    isDoing('Rest');
    shows(NOTHING_FOUND);
    await tap('Add the distance of run');
    await type('Miles', '0.1');
    await tap('Save');
    isMissing(NOTHING_FOUND);
    await passTime(phone, 29 + 60);
    expect(screen.getByRole('button', { name: /^Run, 0\.1 miles in 1 minute, 1 minute/ })).toBeVisible();
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Reports');
    expect(screen.getByRole('button', { name: 'Run, 2 minutes, 0.1 miles, 2 sets' })).toBeVisible();
  });

  test('that never comes in a Set done while an earlier one is corrected is still to be looked at', async () => {
    const { phone } = await start([gpsRun(3, { type: 'time', amount: 60, sets: 2 }, 30)]);
    await passTime(phone, 3 + 60 + 1);
    await tap('Add the distance of run');
    await type('Miles', '0.1');
    await passTime(phone, 29 + 60);
    await tap('Save');
    expect(
      screen.getByRole('button', { name: 'Run, 0.1 miles in 1 minute, 1 minute. GPS was weak. Check the distance' }),
    ).toBeVisible();
  });

  test('is not missed in a timed run if location is refused', async () => {
    const { phone } = await start([TWO_MINUTES], { allowsLocation: false });
    await passTime(phone, 123);
    expect(screen.getByRole('button', { name: 'Run, 2 minutes' })).toBeVisible();
  });

  test('that was poor keeps a run from being the longest or fastest until its distance is confirmed', async () => {
    const mile = gpsRun(3, { type: 'distance', amount: 1609.344 });
    const { phone } = await start([mile]);
    await passTime(phone, 3 + 20);
    await go(phone, running(500));
    isDoing('Workout complete');
    const openBests = async () => {
      await passTime(phone, 1);
      await tap('Done');
      await openTab('Reports');
      await tap('Run, 7 minutes 7 seconds, 1.01 miles, 1 set'); // Totals have it all the same
    };
    await openBests();
    expect(screen.getByLabelText(/^Longest time, 7 minutes 7 seconds/)).toBeVisible();
    expect(screen.queryByLabelText(/^Longest distance/)).toBeNull();
    expect(screen.queryByLabelText(/^Fastest mile/)).toBeNull();
    await tap('Back');
    await openTodayInCalendar();
    await tap('Run, 1.01 miles in 7 minutes 7 seconds. GPS was weak. Check the distance');
    await tap('Save'); // As it was
    await tap('Back');
    await openTab('Reports');
    await tap('Run, 7 minutes 7 seconds, 1.01 miles, 1 set');
    expect(screen.getByLabelText(/^Longest distance, 1\.01 miles/)).toBeVisible();
    expect(screen.getByLabelText(/^Fastest mile, 7 minutes 4 seconds/)).toBeVisible();
  });
});

describe('If the app dies during a run', () => {
  async function killed(options: Parameters<typeof fakePhone>[0] = {}) {
    const { phone, app } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 3);
    await go(phone, running(55));
    const stored = phone.storage.read();
    await app.close();
    const again = fakePhone({ now: '2026-12-24T10:00', stored, ...options });
    await openApp(again);
    await tap('Carry on');
    return again;
  }

  test('it goes on from the distance of a few seconds before', async () => {
    const phone = await killed();
    shows('Paused');
    shows('0.11'); // 192 metres, saved after 50 seconds
    expect(phone.isUsingLocation()).toBe(false);
    await passTime(phone, 1);
    await tap('Resume');
    await go(phone, running(54, 5000)); // 210.336 metres to go, so there after 53
    await go(phone, running(10, 5216));
    isDoing('Ready when you are');
    const [{ distance, time }] = progress(phone).items[0].result.sets;
    expect(distance).toBeCloseTo(412, 1);
    expect(time).toBe(107); // 50 and 57
  });

  test('without access this time, it is completed by hand with what was measured, to be checked', async () => {
    const phone = await killed({ allowsLocation: false });
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 10);
    await tap('Complete exercise');
    expect(progress(phone).items[0].result).toEqual({
      sets: [{ distance: expect.closeTo(192, 1), time: 60 }], weight: null, mayBeOff: true,
    });
  });

  test('while it waits after the run, it waits again', async () => {
    const { phone, app } = await start([QUARTER_MILE, rest(9, 60), PLANK]);
    await passTime(phone, 3);
    await go(phone, running(110));
    const stored = phone.storage.read();
    await app.close();
    const again = fakePhone({ now: '2026-12-24T10:00', stored });
    await openApp(again);
    await tap('Carry on');
    expect(again.locationRequests).toBe(0); // No run is left
    await passTime(again, 1);
    await tap('Resume');
    await passTime(again, 1);
    await tap("I'm ready");
    isDoing('Rest');
  });
});

test("changing the phone's time during a run changes nothing", async () => {
  const { phone } = await start([QUARTER_MILE]);
  await passTime(phone, 3);
  await go(phone, running(26));
  await act(async () => phone.changeClockTo('2026-12-24T07:00'));
  await go(phone, running(26, 104));
  await tap('Complete exercise');
  expect(done(phone).items[0].result.sets).toEqual([{ distance: expect.closeTo(204, 1), time: 52 }]);
});

describe('Planning', () => {
  test('GPS is on at first for Cardio only, can be switched for each item, and means nothing for reps', async () => {
    const phone = fakePhone();
    await openApp(phone);
    const plannedGps = () => saved(phone).workouts[DAY].items.flatMap(({ gps }: { gps?: boolean }) => gps ?? []);
    await add('Run', { Miles: '1' }, 'Distance');
    await add('Run', { Minutes: '20' }, 'Time');
    await add('Plank', { Minutes: '1' });
    await add('Push-ups', { 'Number of reps': '10' });
    expect(plannedGps()).toEqual([true, true, false, false]);

    await tap('Run, 1 mile, 1 set');
    await choose('switch', 'Measure distance with GPS');
    await tap('Save');
    expect(plannedGps()).toEqual([false, true, false, false]);
    await tap('Run, 1 mile, 1 set');
    expect(screen.getByRole('switch', { name: 'Measure distance with GPS' })).not.toBeChecked();
    await tap('Cancel');
    await tap('Push-ups, 10 reps, 1 set');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  test('a planned GPS run logged by hand is not marked as measured', async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00', stored: planned(QUARTER_MILE) });
    await openApp(phone);
    await openTab('Calendar');
    await tap('Thursday 24 December, today, planned');
    await tap('Log by hand');
    await tap('Save');
    expect(done(phone).items).toEqual([
      expect.objectContaining({ gps: false, result: { sets: [{ distance: 402.336 }], weight: null } }),
    ]);
    expect(phone.locationRequests).toBe(0);
  });

  test('an update turns GPS on for Cardio already planned, and leaves what was begun or done alone', async () => {
    const without = ({ gps, ...item }: { gps?: boolean }) => item;
    const recorded = { ...without(BY_HAND), name: 'Run', category: 'Cardio', skipped: false, result: { sets: [], weight: null } };
    const began = new Date('2026-12-24T08:00').getTime();
    const phone = fakePhone({
      now: '2026-12-24T09:00',
      stored: JSON.stringify({
        ...JSON.parse(planned(without(BY_HAND), rest(9, 60), without(PLANK), without(PUSH_UPS))),
        version: 9,
        sessions: { '2026-12-23': { day: '2026-12-23', startedAt: began, duration: 60, endedEarly: null, handLogged: false, items: [recorded] } },
        sessionInProgress: {
          day: DAY, startedAt: began, items: [recorded], part: { kind: 'exercise', item: 0, set: 0, seconds: null },
          partStartedAt: began + 3000, pausedAt: null, pausedFor: 0, savedAt: began + 13_000,
        },
      }),
    });
    await openApp(phone);
    await tap('Carry on');
    expect(phone.locationRequests).toBe(0);
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 1);
    await tap('Complete exercise');
    const { version, workouts, sessions } = saved(phone);
    expect(version).toBe(13);
    expect(workouts[DAY].items.map(({ gps }: { gps?: boolean }) => gps)).toEqual([true, undefined, false, false]);
    expect(sessions['2026-12-23'].items[0].gps).toBe(false);
    expect(sessions[DAY].items[0].result.sets).toEqual([{ distance: 1609.344 }]);
  });
});

describe('Measured on a recorded route', () => {
  /** Runs it with the phone locked, and says how many metres were recorded. */
  async function measure(readings: (Reading | null)[]): Promise<number | undefined> {
    const { phone } = await start([PUSH_UPS, FAR]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    phone.lock();
    await go(phone, readings);
    await unlock(phone);
    await tap('End early');
    await tap('End workout');
    return done(phone).items[1].result.sets[0]?.distance;
  }

  function expectWithin5Percent(measured: number | undefined, metres: number) {
    expect(measured).toBeGreaterThanOrEqual(metres * 0.95);
    expect(measured).toBeLessThanOrEqual(metres * 1.05);
  }

  const qualities = { 'under open sky': openSky, 'among trees': amongTrees, 'with the phone in a pocket': inPocket };
  const routes = {
    'a straight 500 m': { route: straight, metres: 500 },
    'two laps of a track': { route: track, metres: 800 },
    'three times round a block': { route: roundTheBlock, metres: 900 },
    'up and down 50 m ten times': { route: upAndDown, metres: 500 },
  };
  const paces = { strolling: STROLLING, walking: 1.4, jogging: JOGGING, running: RUNNING };
  const each = <Value,>(choices: Record<string, Value>) => Object.entries(choices);

  test.each(
    each(qualities).flatMap(([where, quality]) =>
      each(routes).flatMap(([what, route]) => each(paces).map(([how, pace]) => [what, how, where, { ...route, pace, quality }] as const)),
    ),
  )('%s, %s %s, is within 5%%', async (_what, _how, _where, trip) => {
    expectWithin5Percent(await measure(record(trip)), trip.metres);
  });

  test.each(each(qualities))('with ten stops on the way, %s', async (_, quality) => {
    const trip = { route: straight, metres: 660, quality, stops: { every: 60, seconds: 20 } };
    expectWithin5Percent(await measure(record(trip)), 660);
  });

  test.each(each(qualities))('standing still for 20 minutes %s adds nothing', async (_, quality) => {
    expect(await measure(standStill(20 * 60, quality))).toBeUndefined();
  });

  const WALK = { route: straight, metres: 500, quality: openSky };

  test('readings that say they are inaccurate are ignored', async () => {
    const readings = record(WALK).map((reading, second) =>
      second % 5 === 0 ? { ...reading, ...place(second * 3, 400), accuracy: 60 } : reading,
    );
    expectWithin5Percent(await measure(readings), 500);
  });

  test('impossible jumps are ignored even when they claim to be accurate', async () => {
    const readings = record(WALK).map((reading, second) =>
      second % 60 === 30 ? { ...reading, ...place(0, 900) } : reading,
    );
    expectWithin5Percent(await measure(readings), 500);
  });

  test('a first position that was wrong adds no distance', async () => {
    const [first, ...others] = record(WALK);
    expectWithin5Percent(await measure([{ ...first, ...place(0, 2000) }, ...others]), 500);
  });

  test.each([
    ['a straight line', { route: straight, metres: 500 }],
    ['a track', { route: track, metres: 800 }],
  ])('a signal lost for a minute on %s is bridged', async (_, route) => {
    const readings = record({ ...WALK, ...route }).map((reading, second) => (second > 100 && second < 160 ? null : reading));
    expectWithin5Percent(await measure(readings), route.metres);
  });

  /** What the owner's phone did in ticket 3: say now and then, or always, that a moving user stands still. */
  const lies = {
    'for 25 seconds of each minute': (second: number) => second % 60 < 25,
    'for 5 seconds of every 20': (second: number) => second % 20 < 5,
    'all the time': () => true,
  };
  test.each(
    each(lies).flatMap(([when, isWrong]) =>
      each({ 'a straight 500 m': routes['a straight 500 m'], 'two laps of a track': routes['two laps of a track'] }).flatMap(
        ([what, route]) => each({ walking: 1.4, running: RUNNING }).map(([how, pace]) => [what, how, when, isWrong, { ...route, pace }] as const),
      ),
    ),
  )('%s, %s, is within 5%% though the phone reports no speed %s', async (_what, _how, _when, isWrong, trip) => {
    const readings = record({ ...trip, quality: openSky }).map((reading, second) =>
      isWrong(second) ? { ...reading, speed: 0 } : reading,
    );
    expectWithin5Percent(await measure(readings), trip.metres);
  });

  test('a phone that never says how fast it goes still measures a walk', async () => {
    const readings = record(WALK).map((reading) => ({ ...reading, speed: null }));
    expectWithin5Percent(await measure(readings), 500);
  });

  test('the number on screen follows every step or two, instead of jumping', async () => {
    const stored = JSON.parse(planned(FAR));
    stored.settings.units.distance = 'kilometres';
    const { phone } = await start([], { stored: JSON.stringify(stored) });
    await passTime(phone, 3);
    const shown: number[] = [];
    for (const reading of record({ ...WALK, metres: 100 })) {
      await go(phone, [reading]);
      shown.push(Math.round(Number(screen.getByLabelText(/covered$/).props.children) * 100));
    }
    const jumps = shown.slice(1).map((hundredths, index) => hundredths - shown[index]);
    expect(new Set(jumps)).toEqual(new Set([0, 1])); // Never back, and never past a step of 10 metres
    expect(shown.at(-1)).toBeGreaterThanOrEqual(9);
  });
});
