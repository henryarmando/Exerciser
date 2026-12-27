import { screen, within } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { doAction, drag, openApp, openTab, pressBack, tap, type, wait } from './openApp';
import { topOf, workout } from './planning';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, RUN, saved, shows, start } from './sessions';

const DAY = '2026-12-24';
type Phone = Parameters<typeof saved>[0];
const session = (phone: Phone) => saved(phone).sessions[DAY]?.[0];
const progress = (phone: Phone) => saved(phone).sessionInProgress;
const isMissing = (name: string) => expect(screen.queryByRole('button', { name })).toBeNull();
const hears = (phone: Phone, time: string) => phone.heard.filter((sound) => sound.startsWith(time));

const TRX = exercise(6, 4, { type: 'reps', amount: 8, sets: 3 }, 20);
const SKIPPED = { skipped: true, result: { sets: [], weight: null } };

describe('Skipping', () => {
  test('an Exercise is recorded as Skipped, and the Rest after it goes too', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), PLANK, rest(9, 45), RUN]);
    isMissing('Skip'); // There is nothing to skip in the starting countdown
    await passTime(phone, 10);
    await tap('Skip');
    isDoing('Plank');
    shows('1:00');
    shows('2 of 3 exercises');
    await passTime(phone, 60);
    isDoing('Rest');
    shows('1 of 3 exercises done');
    await passTime(phone, 50);
    await tap('Complete exercise');

    isDoing('Workout complete');
    shows('2 of 3 exercises done');
    expect(screen.getByRole('button', { name: 'Push-ups, Skipped' })).toBeVisible();
    expect(session(phone)).toMatchObject({
      duration: 120, // 10 + 60 + 50
      endedEarly: null,
      items: [
        SKIPPED,
        { kind: 'rest', skipped: true },
        { skipped: false, result: { sets: [{ time: 60 }] } },
        { kind: 'rest', skipped: false },
        { skipped: false, result: { sets: [{ distance: 1609.344 }] } },
      ],
    });
  });

  test('a timed Exercise stops its beeps, and a skipped Rest leads straight on', async () => {
    const { phone } = await start([PLANK, PUSH_UPS, rest(9, 30), exercise(5, 2, { type: 'time', amount: 45 })]);
    await passTime(phone, 61.5); // Beeped at 3 and 2
    await tap('Skip');
    await passTime(phone, 8.5);
    expect(phone.heard).toHaveLength(3 + 2);
    await tap('Complete exercise');
    await passTime(phone, 10);
    await tap('Skip rest');
    isDoing('Plank');
    shows('0:45');
    expect(phone.notification()).toBe('Plank 0:45');
    await passTime(phone, 45);
    expect(phone.heard.slice(-4)).toEqual([
      '09:02:02 countdown', '09:02:03 countdown', '09:02:04 countdown', '09:02:05 workoutComplete',
    ]);
    expect(session(phone).items.map(({ skipped }: { skipped: boolean }) => skipped)).toEqual([true, false, true, false]);
  });

  test('partway keeps the Sets done, which is not Skipped, and the Rest follows', async () => {
    const { phone } = await start([TRX, rest(9, 30), PLANK]);
    await passTime(phone, 5);
    await tap('Complete set');
    await passTime(phone, 5);
    await tap('Skip rest'); // Only the pause between two Sets
    shows('1 of 2 exercises, set 2 of 3');
    await passTime(phone, 5);
    await tap('Skip');
    isDoing('Rest');
    shows('0:30');
    shows('0 of 2 exercises done');
    expect(phone.heard).toHaveLength(3);
    await passTime(phone, 90);
    shows('1 of 2 exercises done');
    expect(screen.getByRole('button', { name: 'TRX rows, 8 reps, 1 of 3 sets' })).toBeVisible();
    expect(session(phone).items[0]).toMatchObject({ skipped: false, result: { sets: [{ reps: 8 }] } });
  });

  test('the last item ends the Workout, with its sound and celebration', async () => {
    const { phone } = await start([PLANK, rest(9, 30), PUSH_UPS]);
    await passTime(phone, 100);
    const { vibrations } = phone;
    await tap('Skip');
    isDoing('Workout complete');
    shows('1 of 2 exercises done');
    expect(phone.heard.at(-1)).toBe('09:01:40 workoutComplete');
    expect(phone.vibrations).toBe(vibrations + 1);
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);
  });

  test('everything is no celebration and no failure, and today can be started again', async () => {
    const { phone } = await start([PUSH_UPS, rest(9, 30), PLANK]);
    await passTime(phone, 5);
    await tap('Skip');
    await passTime(phone, 5);
    await tap('Skip');
    isDoing('Maybe another time');
    shows('Nothing was done, and that is fine');
    expect(screen.queryByTestId('celebration', { includeHiddenElements: true })).toBeNull();
    expect(phone.heard).toHaveLength(3);
    expect(phone.vibrations).toBe(1); // The starting countdown
    expect(session(phone)).toMatchObject({ duration: 10, endedEarly: null, items: [SKIPPED, { skipped: true }, SKIPPED] });

    await passTime(phone, 1);
    await tap('Done');
    await tap('Start workout');
    await passTime(phone, 5);
    await tap('Complete exercise');
    await passTime(phone, 90);
    isDoing('Workout complete');
    expect(session(phone).items[0].skipped).toBe(false);
  });

  test('works while paused, and stays paused', async () => {
    const { phone } = await start([PLANK, PUSH_UPS, exercise(5, 2, { type: 'time', amount: 45 })]);
    await passTime(phone, 13);
    await tap('Pause');
    await passTime(phone, 100);
    await tap('Skip');
    isDoing('Push-ups');
    shows('Paused');
    await passTime(phone, 100);
    await tap('Skip');
    shows('0:45');
    await passTime(phone, 100);
    shows('0:45');
    expect(phone.notification()).toBe('Plank, paused');
    await tap('Resume');
    await passTime(phone, 45);
    expect(phone.heard.at(-1)).toBe('09:05:58 workoutComplete'); // 13 + 300 + 45 seconds after nine
    expect(session(phone).duration).toBe(58);
  });
});

describe('Tapping twice', () => {
  test('completes or skips only one thing, and closes nothing', async () => {
    const { phone } = await start([PUSH_UPS, exercise(4, 4, { type: 'reps', amount: 8 }), RUN]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await passTime(phone, 0.3);
    await tap('Complete exercise');
    isDoing('TRX rows');
    await passTime(phone, 1);
    await tap('Skip');
    await passTime(phone, 0.3);
    await tap('Skip');
    isDoing('Run');
    await passTime(phone, 1);
    await tap('Complete exercise');
    await passTime(phone, 0.3);
    await tap('Done');
    isDoing('Workout complete');
  });

  test('just after a timer ends does not skip what follows', async () => {
    const { phone } = await start([PUSH_UPS, rest(9, 30), RUN]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await tap('Pause'); // The second tap landed where "Pause" now is
    await passTime(phone, 30.2);
    isDoing('Run');
    await tap('Skip');
    await tap('Complete exercise');
    isDoing('Run');
  });
});

describe('Adding to a Rest', () => {
  test('moves its end, its beeps and the notification, each time by 15 seconds', async () => {
    const { phone } = await start([PLANK, rest(9, 30), PUSH_UPS]);
    await passTime(phone, 63 + 28.5); // Beeped at 3 and 2
    expect(hears(phone, '09:01:3')).toEqual(['09:01:30 countdown', '09:01:31 countdown']);
    await tap('Add 15 seconds');
    shows('left of 0:45');
    shows('0:17');
    expect(phone.notification()).toBe('Rest 0:17'); // 16.5, rounded
    await tap('Add 15 seconds');
    shows('0:32');
    await passTime(phone, 31.5);
    isDoing('Push-ups');
    expect(phone.heard.slice(-3)).toEqual(['09:02:00 countdown', '09:02:01 countdown', '09:02:02 countdown']);
    isMissing('Add 15 seconds');
    expect(progress(phone).items[1].seconds).toBe(30); // What was planned
  });

  test('works between Sets, and while paused', async () => {
    const { phone } = await start([TRX]);
    await passTime(phone, 10);
    await tap('Complete set');
    await passTime(phone, 10);
    await tap('Pause');
    await tap('Add 15 seconds');
    shows('0:25');
    await passTime(phone, 100);
    await tap('Resume');
    await passTime(phone, 25);
    shows('1 of 1 exercise, set 2 of 3');
    expect(phone.heard.at(-1)).toBe('09:02:24 countdown'); // Its end was at 20 + 100 + 25 seconds after nine
  });
});

/** What is left, from top to bottom of the screen. */
const left = () =>
  screen
    .getAllByHintText('Drag its handle to move it')
    .sort((a, b) => topOf(a)! - topOf(b)!)
    .map((row) => row.props.accessibilityLabel);

describe('Reordering', () => {
  const ITEMS = [PUSH_UPS, rest(8, 30), PLANK, rest(9, 45), RUN, TRX];

  test('changes what is left, not what is going on or the plan, and Rests stay between Exercises', async () => {
    const { phone } = await start(ITEMS);
    await passTime(phone, 10);
    await tap('Reorder');
    shows('Now: Push-ups');
    expect(left()).toEqual([
      'Plank, 1 minute, 1 set', 'Rest for 45 seconds, after Plank', 'Run, 1 mile, 1 set', 'TRX rows, 8 reps, 3 sets',
    ]);
    await doAction('Run, 1 mile, 1 set', 'moveUp');
    await drag('TRX rows, 8 reps, 3 sets', -1000);
    expect(left()).toEqual([
      'TRX rows, 8 reps, 3 sets', 'Rest for 45 seconds, after TRX rows', 'Run, 1 mile, 1 set', 'Plank, 1 minute, 1 set',
    ]);
    await tap('Done');
    shows('Next: rest for 30 seconds');
    shows('Then TRX rows, 3 sets of 8');
    await tap('Complete exercise');
    await passTime(phone, 30);
    isDoing('TRX rows');
    await tap('End early');
    await tap('End workout');
    const results = screen.getAllByHintText('Opens it to correct what you did').map((row) => row.props.accessibilityLabel);
    expect(results).toEqual(['Push-ups, 10 reps', 'TRX rows, Not done', 'Run, Not done', 'Plank, Not done']);
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Calendar');
    await tap('Thursday 24 December, today, ended early');
    expect(within(screen.getByLabelText('Workout')).getAllByLabelText(/set/).map((row) => row.props.accessibilityLabel)).toEqual([
      'Push-ups, 10 reps, 1 set', 'Plank, 1 minute, 1 set', 'Run, 1 mile, 1 set', 'TRX rows, 8 reps, 3 sets',
    ]);
  });

  test('timers go on meanwhile without losing a beep, and the list follows', async () => {
    const { phone } = await start([PLANK, rest(8, 30), PUSH_UPS, RUN, TRX]);
    await passTime(phone, 3 + 55);
    await tap('Reorder');
    shows('Plank, 0:05 left');
    await passTime(phone, 2);
    await doAction('Run, 1 mile, 1 set', 'moveUp');
    await passTime(phone, 3);
    expect(phone.heard.slice(-4)).toEqual([
      '09:01:00 countdown', '09:01:01 countdown', '09:01:02 countdown', '09:01:03 exerciseComplete',
    ]);
    shows('Rest, 0:30 left');
    await passTime(phone, 30);
    shows('Now: Run');
    expect(left()).toEqual(['Push-ups, 10 reps, 1 set', 'TRX rows, 8 reps, 3 sets']);
  });

  test('is offered only while there is something to reorder', async () => {
    const { phone } = await start([PUSH_UPS, rest(8, 30), PLANK, RUN]);
    await tap('Reorder'); // Also during the starting countdown
    expect(left()).toHaveLength(4);
    await pressBack();
    await passTime(phone, 10);
    await tap('Complete exercise');
    await tap('Reorder');
    await passTime(phone, 30);
    shows('There is nothing left to put in another order.');
    await tap('Done');
    isMissing('Reorder');
  });
});

describe('Correcting a Result', () => {
  test('during the Rest that follows, which goes on counting down', async () => {
    const { phone } = await start([
      exercise(7, 1, { type: 'reps', amount: 10, sets: 2, weight: 9.0718474 }, 0),
      rest(9, 30),
      PLANK,
    ]);
    await passTime(phone, 10);
    isMissing('Correct push-ups');
    await tap('Complete set');
    await passTime(phone, 10);
    await tap('Complete exercise');
    await passTime(phone, 10);
    await tap('Correct push-ups');
    shows('Rest, 0:20 left');
    expect(screen.getByLabelText('Weight in pounds')).toHaveDisplayValue('20');
    await type('Set 2, number of reps', '7');
    await type('Weight in pounds', '25');
    await passTime(phone, 18);
    shows('Rest, 0:02 left');
    expect(phone.heard.at(-1)).toBe('09:00:48 countdown');
    await tap('Save');
    await passTime(phone, 2);
    isDoing('Plank');
    expect(phone.heard.at(-1)).toBe('09:00:49 countdown');
    expect(progress(phone).items[0].target).toMatchObject({ amount: 10, weight: 9.0718474 }); // No screen shows it

    await passTime(phone, 60);
    expect(screen.getByRole('button', { name: 'Push-ups, 10, 7 reps with 25 pounds' })).toBeVisible();
    shows('2 exercises done');
  });

  test('without a Rest, it can still be done during what follows, even as that ends', async () => {
    const { phone } = await start([PUSH_UPS, PLANK]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await passTime(phone, 55);
    await tap('Correct push-ups');
    shows('Plank, 0:05 left');
    await type('Number of reps', '12');
    await passTime(phone, 5);
    expect(phone.heard.at(-1)).toBe('09:01:10 workoutComplete');
    await tap('Save');
    isDoing('Workout complete');
    expect(screen.getByRole('button', { name: 'Push-ups, 12 reps' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, 1 minute' })).toBeVisible();
  });

  test('on the finish screen, in the chosen units, and only what is retyped changes', async () => {
    const { phone } = await start([PLANK, RUN]);
    await passTime(phone, 70);
    await tap('Complete exercise');
    await tap('Run, 1 mile');
    expect(screen.getByLabelText('Miles')).toHaveDisplayValue('1');
    await type('Miles', '1.25');
    await tap('Save');
    await tap('Run, 1.25 miles');
    await tap('Save');
    await tap('Plank, 1 minute');
    await type('Minutes', '0');
    await type('Seconds', '45');
    await tap('Save');
    expect(screen.getByRole('button', { name: 'Plank, 45 seconds' })).toBeVisible();
    isDoing('Workout complete');
    expect(session(phone).items.map(({ result }: { result: object }) => result)).toEqual([
      { sets: [{ time: 45 }], weight: null },
      { sets: [{ distance: 2011.68 }], weight: null },
    ]);
  });

  test('a Set done while correcting an earlier one is kept', async () => {
    const { phone } = await start([exercise(1, 2, { type: 'time', amount: 20, sets: 3 }, 10)]);
    await passTime(phone, 25);
    await tap('Correct plank');
    await type('Seconds', '15');
    await passTime(phone, 30); // The Rest and the second Set
    await tap('Save');
    await passTime(phone, 8 + 20);
    expect(screen.getByRole('button', { name: 'Plank, 15 seconds, 20 seconds, 20 seconds' })).toBeVisible();
  });

  test("an emptied Set wasn't done, and one Skipped by mistake can be filled in", async () => {
    const { phone } = await start([PUSH_UPS, TRX]);
    await passTime(phone, 10);
    await tap('Skip');
    await passTime(phone, 1);
    await tap('Correct push-ups');
    await type('Number of reps', '9');
    await tap('Save');

    await tap('Correct push-ups');
    expect(screen.getByLabelText('Number of reps')).toHaveDisplayValue('9');
    await type('Number of reps', '');
    await tap('Save');
    await tap('End early');
    await tap('End workout');
    expect(screen.getByRole('button', { name: 'Push-ups, Skipped' })).toBeVisible();
  });
});

describe('Ending early', () => {
  test('asks first, keeps every Result, and records the reason', async () => {
    const { phone } = await start([PUSH_UPS, rest(9, 30), TRX, PLANK]);
    await passTime(phone, 10);
    await tap('Complete exercise');
    await passTime(phone, 35);
    await tap('Complete set');
    await passTime(phone, 5);
    const { vibrations } = phone;
    const sounds = phone.heard.length;
    await tap('End early');
    shows('End early?');
    await type('Reason', ' Felt dizzy ');
    await passTime(phone, 100); // Deciding isn't exercising
    await tap('End workout');

    isDoing('Good call');
    shows('Ended early, 1 of 3 exercises done');
    shows('0:50');
    expect(screen.getByRole('button', { name: 'TRX rows, 8 reps, 1 of 3 sets' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, Not done' })).toBeVisible();
    expect(screen.queryByTestId('celebration', { includeHiddenElements: true })).toBeNull();
    expect([phone.heard.length, phone.vibrations]).toEqual([sounds, vibrations]);
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);
    expect(progress(phone)).toBeNull();
    expect(session(phone)).toMatchObject({
      duration: 50,
      endedEarly: { reason: 'Felt dizzy' },
      items: [
        { skipped: false, result: { sets: [{ reps: 10 }] } },
        { skipped: false },
        { skipped: false, result: { sets: [{ reps: 8 }] } },
        { skipped: false, result: { sets: [] } },
      ],
    });

    await passTime(phone, 1);
    await tap('Plank, Not done');
    await tap('Save'); // Nothing filled in
    expect(screen.getByRole('button', { name: 'Plank, Not done' })).toBeVisible();
    await tap('Done');
    shows("You ended today's workout early, after 50 seconds. What you did still counts.");
    isMissing('Start workout');
  });

  test.each([
    ['Keep going', () => tap('Keep going')],
    ['Cancel', () => tap('Cancel')],
    ['the Back button', pressBack],
  ])('%s carries on where it was', async (_, goBack) => {
    const { phone } = await start([PLANK]);
    await passTime(phone, 13);
    await tap('End early');
    expect(phone.notification()).toBe('Plank, paused');
    await passTime(phone, 100);
    await goBack();
    isDoing('Plank');
    shows('0:50');
    await passTime(phone, 50);
    expect(phone.heard.at(-1)).toBe('09:02:43 workoutComplete');
    expect(session(phone).endedEarly).toBeNull();
  });

  test('one that was already paused stays paused, and the reason is optional', async () => {
    const { phone } = await start([PLANK]);
    await passTime(phone, 13);
    await tap('Pause');
    await passTime(phone, 10);
    await tap('End early');
    await tap('Keep going');
    await passTime(phone, 100);
    shows('Paused');
    shows('0:50');
    await tap('End early');
    await tap('End workout');
    isDoing('Maybe another time');
    expect(session(phone)).toMatchObject({ duration: 13, endedEarly: { reason: null } });
    expect(session(phone).items[0].skipped).toBe(false);
    await passTime(phone, 1);
    await tap('Done');
    expect(screen.getByRole('button', { name: 'Start workout' })).toBeVisible();
  });
});

describe('The celebration', () => {
  const dots = () =>
    screen
      .getByTestId('celebration', { includeHiddenElements: true })
      .children.map((dot) => (typeof dot === 'string' ? null : dot.props.jestAnimatedStyle.value.transform));

  test('moves for about a second', async () => {
    const { phone } = await start([PLANK], { reducedMotion: false });
    await passTime(phone, 63);
    const first = dots();
    await wait(300);
    expect(dots()).not.toEqual(first);
    await wait(1000);
    const last = dots();
    await wait(1000);
    expect(dots()).toEqual(last);
  });

  test('stands still with reduced motion, and vibrates once', async () => {
    const { phone } = await start([PUSH_UPS]);
    await passTime(phone, 10);
    const { vibrations } = phone;
    await tap('Complete exercise');
    const first = dots();
    await wait(300);
    expect(dots()).toEqual(first);
    expect(phone.vibrations).toBe(vibrations + 1);
  });
});

describe('An update of the app', () => {
  const stored = (changes: object) => JSON.stringify({ ...JSON.parse(planned(PLANK)), version: 5, ...changes });
  const push = {
    ...PUSH_UPS,
    name: 'Push-ups',
    category: 'Chest',
    result: { sets: [{ reps: 10 }], weight: null },
  };

  test('keeps a finished Session and one in progress from version 5', async () => {
    const began = new Date('2026-12-24T08:00').getTime();
    const inProgress = {
      day: DAY,
      startedAt: began,
      items: [push, { id: 9, kind: 'rest', seconds: 30 }],
      part: { kind: 'rest', item: 1, set: 0, seconds: 30 },
      partStartedAt: began + 13000,
      pausedAt: null,
      pausedFor: 0,
    };
    const phone = fakePhone({
      now: '2026-12-24T09:00',
      stored: stored({
        sessions: { [DAY]: { day: DAY, startedAt: began, duration: 63, items: [push] } },
        sessionInProgress: inProgress,
      }),
    });
    await openApp(phone);
    await tap('Carry on');
    expect(saved(phone)).toMatchObject({
      version: 14,
      sessions: {
        [DAY]: [{ day: DAY, slot: 0, startedAt: began, duration: 63, endedEarly: null, items: [{ ...push, skipped: false }] }],
      },
      sessionInProgress: {
        ...inProgress,
        slot: 0,
        pausedAt: began + 13000,
        items: [{ ...push, skipped: false }, { id: 9, kind: 'rest', seconds: 30, skipped: false }],
      },
    });
  });
});
