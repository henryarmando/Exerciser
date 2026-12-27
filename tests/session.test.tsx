import { act, screen } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { go, gpsRun, running } from './gps';
import { openApp, openTab, pressBack, tap, type } from './openApp';
import {
  exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, RUN, saved, shows, start, unlock,
} from './sessions';

test('a Workout is guided from the starting countdown to the end, and is saved', async () => {
  const { phone } = await start([
    exercise(1, 1, { type: 'reps', amount: 10, sets: 2, weight: 9.0718474 }, 30),
    rest(2, 45),
    exercise(3, 2, { type: 'time', amount: 90 }),
    exercise(4, 3, { type: 'distance', amount: 1609.344 }),
  ]);
  isDoing('Get ready');
  shows('3 exercises');
  shows('3');
  shows('Next: push-ups, 2 sets of 10 with 20 pounds');
  shows('Then rest for 30 seconds');

  await passTime(phone, 3);
  isDoing('Push-ups');
  shows('1 of 3 exercises, set 1 of 2');
  shows('10');
  shows('reps with 20 pounds');
  shows('Next: rest for 30 seconds');
  shows('Then set 2 of 2');

  await passTime(phone, 20);
  await tap('Complete set');
  isDoing('Rest');
  shows('Push-ups, set 1 of 2 done');
  shows('0:30');

  await passTime(phone, 30);
  isDoing('Push-ups');
  shows('1 of 3 exercises, set 2 of 2');
  await passTime(phone, 20);
  await tap('Complete exercise');
  isDoing('Rest');
  shows('1 of 3 exercises done');
  shows('Next: plank, 1 minute 30 seconds');

  await passTime(phone, 45);
  isDoing('Plank');
  await passTime(phone, 10);
  shows('1:20');
  shows('left of 1:30');
  await passTime(phone, 80);

  isDoing('Run'); // There is no Rest between these two
  shows('mile');
  shows('Then you are done');
  await passTime(phone, 600);
  await tap('Complete exercise');

  isDoing('Workout complete');
  shows('3 exercises done');
  shows('13:28'); // 3 + 20 + 30 + 20 + 45 + 90 + 600 seconds
  await passTime(phone, 1); // A double tap would do nothing
  await tap('Done');
  shows("✓ Today's workout is done, in 13 minutes 28 seconds.");

  const { sessions, sessionInProgress } = saved(phone);
  expect(sessionInProgress).toBeNull();
  expect(Object.keys(sessions)).toEqual(['2026-12-24']);
  expect(sessions['2026-12-24']).toHaveLength(1);
  expect(sessions['2026-12-24'][0]).toEqual({
    day: '2026-12-24',
    slot: 0,
    startedAt: new Date('2026-12-24T09:00').getTime(),
    duration: 808,
    endedEarly: null,
    handLogged: false,
    items: [
      {
        id: 1,
        kind: 'exercise',
        exerciseId: 1,
        name: 'Push-ups',
        category: 'Chest',
        target: { type: 'reps', amount: 10, sets: 2, weight: 9.0718474 },
        restBetweenSets: 30,
        gps: false,
        result: { sets: [{ reps: 10 }, { reps: 10 }], weight: 9.0718474 },
        skipped: false,
      },
      { id: 2, kind: 'rest', seconds: 45, skipped: false },
      expect.objectContaining({ name: 'Plank', result: { sets: [{ time: 90 }], weight: null } }),
      expect.objectContaining({ name: 'Run', result: { sets: [{ distance: 1609.344 }], weight: null } }),
    ],
  });
});

describe('What is heard', () => {
  test('beeps end every timer, and a completed Exercise and Workout each have their own sound', async () => {
    const { phone } = await start([
      exercise(1, 2, { type: 'time', amount: 20, sets: 2 }, 10),
      rest(9, 30),
      PUSH_UPS,
      exercise(4, 2, { type: 'time', amount: 10 }),
    ]);
    await passTime(phone, 100);
    await tap('Complete exercise');
    await passTime(phone, 60);

    expect(phone.heard).toEqual([
      '09:00:00 countdown', '09:00:01 countdown', '09:00:02 countdown', // Starting
      '09:00:20 countdown', '09:00:21 countdown', '09:00:22 countdown', // The first Set
      '09:00:30 countdown', '09:00:31 countdown', '09:00:32 countdown', // The Rest between Sets
      '09:00:50 countdown', '09:00:51 countdown', '09:00:52 countdown', '09:00:53 exerciseComplete',
      '09:01:20 countdown', '09:01:21 countdown', '09:01:22 countdown', // The Rest
      '09:01:40 exerciseComplete', // Push-ups, completed by hand
      '09:01:47 countdown', '09:01:48 countdown', '09:01:49 countdown', '09:01:50 workoutComplete',
    ]);
    expect(phone.vibrations).toBe(6); // One for each timer
  });

  test('three beeps also when the phone needs a moment, for the starting countdown and at the Target of a run', async () => {
    const { phone } = await start([gpsRun(3, { type: 'distance', amount: 40 })], { notifyingTakes: 5 });
    await passTime(phone, 4);
    expect(phone.heard.map((each) => each.slice(9))).toEqual(['countdown', 'countdown', 'countdown']);
    await go(phone, running(20));
    expect(phone.heard.slice(3).map((each) => each.slice(9))).toEqual([
      'countdown', 'countdown', 'countdown', 'workoutComplete',
    ]);
  });

  test('three beeps also when starting takes the phone longer, and the countdown is never cut short', async () => {
    const { phone } = await start([PLANK], { startingTakes: 900 });
    shows('3');
    await passTime(phone, 2.9);
    isDoing('Get ready');
    expect(phone.heard.map((each) => each.slice(9))).toEqual(['countdown', 'countdown', 'countdown']);
    await passTime(phone, 0.2);
    isDoing('Plank');
  });

  test('the last Exercise ends with the Workout sound only, also by hand', async () => {
    const { phone } = await start([PUSH_UPS]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    expect(phone.heard.slice(3)).toEqual(['09:00:10 workoutComplete']);
  });
});

describe('Pausing', () => {
  test('stops a timer and its sounds, and is left out of the duration', async () => {
    const { phone } = await start([PLANK]);
    await passTime(phone, 1.5);
    await tap('Pause'); // During the starting countdown
    shows('Paused');
    expect(phone.heard).toHaveLength(2);
    await passTime(phone, 100);
    isDoing('Get ready');
    await tap('Resume');
    await passTime(phone, 1.5);
    isDoing('Plank');

    await passTime(phone, 57.5);
    await tap('Pause');
    await passTime(phone, 1000);
    shows('0:03');
    await tap('Resume');
    await passTime(phone, 2.5);
    isDoing('Workout complete');
    shows('1:03');
    expect(phone.heard.slice(-3)).toEqual(['09:19:21 countdown', '09:19:22 countdown', '09:19:23 workoutComplete']);
  });

  test('works during a Rest, and during an Exercise without a timer', async () => {
    const { phone } = await start([PUSH_UPS, rest(9, 30), PLANK]);
    await passTime(phone, 13);
    await tap('Pause');
    shows('Paused');
    expect(screen.queryByRole('button', { name: 'Complete exercise' })).toBeNull();
    await passTime(phone, 500);
    await tap('Resume');
    await passTime(phone, 1);
    await tap('Complete exercise');

    await passTime(phone, 10);
    await tap('Pause');
    await passTime(phone, 500);
    shows('0:20');
    await tap('Resume');
    await passTime(phone, 20 + 60);
    shows('1:44'); // 3 + 10 + 1 + 30 + 60
  });
});

describe('With the phone locked', () => {
  const ITEMS = [PLANK, rest(9, 30), exercise(5, 2, { type: 'time', amount: 45 }), PUSH_UPS];

  test('it goes on from one item to the next on time, and the notification follows', async () => {
    const { phone } = await start(ITEMS);
    expect(phone.notification()).toBe('Get ready 0:03');
    expect(phone.isScreenKeptOn()).toBe(true);
    phone.lock();
    await passTime(phone, 13);
    expect(phone.notification()).toBe('Plank 0:50');
    await passTime(phone, 60);
    expect(phone.notification()).toBe('Rest 0:20');
    await passTime(phone, 30);
    expect(phone.notification()).toBe('Plank 0:35');
    await passTime(phone, 40);
    expect(phone.notification()).toBe('Push-ups 0:05'); // Without a timer, it counts up
    expect(phone.heard.filter((sound) => sound.endsWith('exerciseComplete'))).toEqual([
      '09:01:03 exerciseComplete',
      '09:02:18 exerciseComplete',
    ]);

    await unlock(phone);
    isDoing('Push-ups');
    await tap('Pause');
    expect(phone.notification()).toBe('Push-ups, paused');
    await passTime(phone, 60);
    await tap('Resume');
    expect(phone.notification()).toBe('Push-ups 0:05');
    await passTime(phone, 1);
    await tap('Complete exercise');
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);
  });

  test('a Workout can finish and be saved while locked', async () => {
    const { phone } = await start([PLANK]);
    phone.lock();
    await passTime(phone, 300);
    expect(phone.heard.at(-1)).toBe('09:01:03 workoutComplete');
    expect(phone.notification()).toBeNull();
    await unlock(phone);
    isDoing('Workout complete');
    shows('1:03');
  });

  test('a phone that sleeps too long catches up with the plan, with one sound for all it missed', async () => {
    const { phone } = await start(ITEMS, { stopsLockedApps: true });
    await passTime(phone, 4);
    phone.lock();
    await passTime(phone, 100); // The second Plank should have run for 11 seconds by now
    expect(phone.heard).toHaveLength(3);
    await unlock(phone);
    isDoing('Plank');
    shows('0:34');
    expect(phone.heard).toHaveLength(3); // What ended last was the Rest, which has no sound of its own
    await passTime(phone, 34);
    expect(phone.heard.at(-1)).toBe('09:02:18 exerciseComplete');
    await passTime(phone, 1);
    await tap('Complete exercise');
    expect(screen.getByRole('button', { name: 'Plank, 1 minute' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, 45 seconds' })).toBeVisible();
  });

  test('twenty minutes run to the second, with music left alone until the last three', async () => {
    const { phone } = await start([exercise(1, 2, { type: 'time', amount: 1200 }), PUSH_UPS]);
    phone.lock();
    await passTime(phone, 3 + 1196);
    expect(phone.heard).toHaveLength(3); // The starting countdown
    await passTime(phone, 60);
    expect(phone.heard.slice(3)).toEqual([
      '09:20:00 countdown', '09:20:01 countdown', '09:20:02 countdown', '09:20:03 exerciseComplete',
    ]);
  });

  test('a beep that would mark the wrong moment is left out, and the rest stay on time', async () => {
    const { phone } = await start([PLANK], { stopsLockedApps: true });
    await passTime(phone, 4);
    phone.lock();
    await passTime(phone, 56.8);
    await unlock(phone); // 0.8 seconds too late for the first beep
    await passTime(phone, 3);
    expect(phone.heard.slice(3)).toEqual(['09:01:01 countdown', '09:01:02 countdown', '09:01:03 workoutComplete']);
  });

  test('it works without notification access', async () => {
    const { phone } = await start([PLANK], { allowsNotifications: false });
    phone.lock();
    await passTime(phone, 63);
    expect(phone.heard.at(-1)).toBe('09:01:03 workoutComplete');
  });
});

test('a phone locked before the Workout has begun starts nothing, and it can be started again', async () => {
  const phone = fakePhone({ stored: planned(PLANK) });
  const { requestAccess } = phone.notifications;
  phone.notifications.requestAccess = async () => {
    phone.lock();
    return true;
  };
  await openApp(phone);
  await tap('Start workout');
  await unlock(phone);
  await passTime(phone, 63);
  expect(phone.heard).toEqual([]);

  phone.notifications.requestAccess = requestAccess;
  await tap('Start workout');
  isDoing('Get ready');
});

describe('Leaving the screen', () => {
  test('keeps the Session going, and Today leads back to it', async () => {
    const { phone } = await start([PLANK, PUSH_UPS]);
    await pressBack();
    await openTab('Reports');
    await passTime(phone, 33);
    await openTab('Today');
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
    await tap('Return to workout');
    isDoing('Plank');
    shows('0:30');

    await pressBack();
    await passTime(phone, 30);
    expect(phone.heard.at(-1)).toBe('09:01:03 exerciseComplete');
  });

  test('today offers no second start once its Workout is done', async () => {
    const { phone } = await start([PLANK]);
    await pressBack();
    await passTime(phone, 63);
    shows("✓ Today's workout is done, in 1 minute 3 seconds.");
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();
  });
});

describe('While it runs', () => {
  test('changing the plan or the Exercise changes neither the Session nor its record', async () => {
    const { phone } = await start([PLANK, rest(9, 30), PUSH_UPS]);
    await passTime(phone, 13);
    await pressBack();
    await tap('Push-ups, 10 reps, 1 set');
    await type('Number of reps', '99');
    await tap('Save');
    await openTab('Exercises');
    await tap('Push-ups');
    await type('Name', 'Press-ups');
    await tap('Save');
    await tap('Plank');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Today');
    await tap('Press-ups, 99 reps, 1 set');
    await tap('Remove from workout');
    shows('Nothing planned today');

    await tap('Return to workout');
    isDoing('Plank');
    shows('0:50');
    await passTime(phone, 80);
    isDoing('Push-ups');
    shows('10');
    await passTime(phone, 1);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');

    const { sessions, plans } = saved(phone);
    expect(plans[0].workouts).toEqual({});
    expect(sessions['2026-12-24'][0].items.map(({ name }: { name?: string }) => name)).toEqual([
      'Plank', undefined, 'Push-ups',
    ]);
  });

  test.each([
    ['forward', '2026-12-24T15:00'],
    ['back', '2026-12-23T08:00'],
  ])("moving the phone's time %s neither skips nor stretches anything", async (_, time) => {
    const { phone } = await start([PLANK, rest(9, 30), PUSH_UPS]);
    await passTime(phone, 13);
    await act(async () => phone.changeClockTo(time));
    shows('0:50');
    await passTime(phone, 49);
    isDoing('Plank');
    await passTime(phone, 1);
    isDoing('Rest');
    expect(phone.notification()).toBe('Rest 0:30');
    await passTime(phone, 31);
    await tap('Complete exercise');
    shows('1:34');
  });

  test('its state is saved at every change', async () => {
    const { phone } = await start([PLANK, PUSH_UPS]);
    const progress = () => saved(phone).sessionInProgress;
    expect(progress().part).toEqual({ kind: 'countdown', seconds: 3 });
    await passTime(phone, 3);
    expect(progress().part).toEqual({ kind: 'exercise', item: 0, set: 0, seconds: 60 });
    await tap('Pause');
    expect(progress().pausedAt).toBe(new Date('2026-12-24T09:00:03').getTime());
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 60);
    expect(progress().items[0].result.sets).toEqual([{ time: 60 }]);
  });
});

test('a Session that runs past midnight belongs to the day it started', async () => {
  const { phone } = await start([PLANK, PUSH_UPS], { now: '2026-12-24T23:59' });
  await pressBack();
  await passTime(phone, 120);
  shows('Friday');
  await tap('Return to workout');
  await tap('Complete exercise');
  isDoing('Workout complete');
  await passTime(phone, 1);
  await tap('Done');
  shows('Nothing planned today');
  await openTab('Calendar');
  expect(screen.getByRole('button', { name: 'Thursday 24 December, completed' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Friday 25 December, today, nothing planned' })).toBeVisible();
});

test('a Rest left at the very end is skipped, and a Rest between Sets can be none', async () => {
  const { phone } = await start([exercise(4, 4, { type: 'reps', amount: 8, sets: 2 }, 0), rest(9, 30)]);
  shows('Next: TRX rows, 2 sets of 8');
  await passTime(phone, 4);
  await tap('Complete set');
  shows('1 of 1 exercise, set 2 of 2');
  shows('Then you are done');
  await passTime(phone, 1);
  await tap('Complete exercise');
  isDoing('Workout complete');
});

test('closing the app stops the timers and the notification', async () => {
  const { phone, app } = await start([PLANK]);
  await app.close();
  await passTime(phone, 63);
  expect(phone.heard).toEqual([]);
  expect(phone.notification()).toBeNull();
  expect(phone.isScreenKeptOn()).toBe(false);
});

test('without reduced motion it all works the same', async () => {
  const { phone } = await start([RUN, PLANK], { reducedMotion: false, darkMode: true });
  await passTime(phone, 4);
  await tap('Complete exercise');
  await passTime(phone, 60);
  isDoing('Workout complete');
});
