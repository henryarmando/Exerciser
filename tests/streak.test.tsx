import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap } from './openApp';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, saved, shows, start } from './sessions';

// In December 2026 the 21st is a Monday and the 24th a Thursday.

const NONE = 'Ready for a new streak. Finish an exercise today to start one.';
const showsStreak = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();

const aSession = (day: string) => ({
  day,
  startedAt: new Date(`${day}T08:00`).getTime(),
  duration: 60,
  endedEarly: null,
  items: [
    { ...PUSH_UPS, name: 'Push-ups', category: 'Chest', result: { sets: [{ reps: 10 }], weight: null }, skipped: false },
  ],
});

/** What the version before Streaks stored, with a finished Session on each of these days. */
const storedWith = (days: string[], changes: object = {}) =>
  JSON.stringify({
    ...JSON.parse(planned()),
    version: 6,
    workouts: {},
    sessions: Object.fromEntries(days.map((day) => [day, aSession(day)])),
    sessionInProgress: null,
    ...changes,
  });

/**
 * Opens the app at nine on the first day given. Days after it are Workout Days to come: they
 * count once the clock gets there, which saves carrying out a Session on each.
 */
async function openOn(day: string, workoutDays: string[]) {
  const phone = fakePhone({ now: `${day}T09:00`, stored: storedWith(workoutDays) });
  return { phone, app: await openApp(phone) };
}

const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));

/** Chooses the Streak Rule in Settings, then goes back to Today. */
async function changeRule(...rules: ('Every day' | 'Every other day')[]) {
  await openTab('Settings');
  for (const rule of rules) await choose('radio', rule);
  await openTab('Today');
}

describe('The Streak on Today', () => {
  test('is an invitation at first, and counts today once an Exercise is finished', async () => {
    const { phone } = await start([PLANK, PUSH_UPS]);
    await pressBack();
    showsStreak(NONE);
    await tap('Return to workout');
    await passTime(phone, 64);
    await tap('Complete exercise');
    isDoing('Workout complete');
    await passTime(phone, 1);
    await tap('Done');
    showsStreak('Streak: 1 workout day');
    shows('day\nstreak');
  });

  test('shows with nothing planned, and leaves the day and date readable', async () => {
    await openOn('2026-12-24', ['2026-12-19', '2026-12-20', '2026-12-22', '2026-12-23', '2026-12-24']);
    shows('Nothing planned today');
    shows('Thursday');
    shows('24 December');
    showsStreak('Streak: 5 workout days'); // The 21st was a Rest Day, which adds nothing
    shows('5');
  });
});

describe('Every other day, the rule at first', () => {
  test('one day off keeps the Streak, two in a row break it, and today is only counted off once over', async () => {
    const { phone } = await openOn('2026-12-22', ['2026-12-19', '2026-12-20', '2026-12-22']);
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-12-23T00:00');
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-12-24T23:59:59'); // The 23rd was off, and today isn't over
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-12-25T00:00');
    showsStreak(NONE);
  });

  test('a Streak starts after the last two days off in a row', async () => {
    await openOn('2026-12-24', ['2026-12-17', '2026-12-18', '2026-12-21', '2026-12-23']);
    showsStreak('Streak: 2 workout days');
  });

  test('runs on over the end of a year and of February', async () => {
    const { phone } = await openOn('2027-01-02', [
      '2026-12-30', '2026-12-31', '2027-01-02', // Then broken for a year
      '2028-02-27', '2028-02-29', '2028-03-01', // A leap year
    ]);
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2028-03-02T09:00');
    showsStreak('Streak: 3 workout days');
  });

  // Only a check in a time zone that changes its clocks: TZ=America/New_York npx jest streak
  test('runs on over the days on which clocks change', async () => {
    const { phone } = await openOn('2026-03-09', [
      '2026-03-07', '2026-03-08', '2026-03-09',
      '2026-10-31', '2026-11-01', '2026-11-02',
    ]);
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-11-02T00:00');
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-11-02T23:59:59');
    showsStreak('Streak: 3 workout days');
  });

  test('days ahead of a clock that is set back do not count yet', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-23', '2026-12-24']);
    showsStreak('Streak: 2 workout days');
    await act(async () => phone.changeClockTo('2026-12-23T12:00'));
    showsStreak('Streak: 1 workout day');
  });
});

describe('Every day', () => {
  test('a day off breaks the Streak, but not until it is over', async () => {
    const { phone } = await openOn('2026-12-21', ['2026-12-21', '2026-12-22']);
    await changeRule('Every day');
    await moveTo(phone, '2026-12-23T23:59:59');
    showsStreak('Streak: 2 workout days');
    await moveTo(phone, '2026-12-24T00:00');
    showsStreak(NONE);
  });
});

describe('Changing the Streak Rule', () => {
  test('is remembered', async () => {
    const { phone, app } = await openOn('2026-12-24', []);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Every other day' })).toBeChecked();
    await choose('radio', 'Every day');
    await app.close();
    await openApp(phone);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Every day' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Every other day' })).not.toBeChecked();
  });

  test('to every day keeps a Streak with days off before it, yesterday included', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-18', '2026-12-20', '2026-12-22', '2026-12-24', '2026-12-25']);
    showsStreak('Streak: 4 workout days');
    await changeRule('Every day'); // The 19th, 21st and 23rd were off
    showsStreak('Streak: 4 workout days');
    await moveTo(phone, '2026-12-26T09:00');
    showsStreak('Streak: 5 workout days');
    await moveTo(phone, '2026-12-27T00:00');
    showsStreak(NONE);
  });

  test('to every day after a day off leaves today to keep the Streak', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-20', '2026-12-22']);
    await changeRule('Every day');
    showsStreak('Streak: 2 workout days');
    await moveTo(phone, '2026-12-25T00:00');
    showsStreak(NONE);
  });

  test('to every day applies to that very day, even right after a Workout Day', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-22', '2026-12-23']);
    await changeRule('Every day');
    showsStreak('Streak: 2 workout days');
    await moveTo(phone, '2026-12-25T00:00'); // Every other day would have allowed the 24th off
    showsStreak(NONE);
  });

  test('to every other day allows that very day off', async () => {
    const { phone } = await openOn('2026-12-21', ['2026-12-21', '2026-12-22', '2026-12-25']);
    await changeRule('Every day');
    await moveTo(phone, '2026-12-23T09:00');
    await changeRule('Every other day');
    await moveTo(phone, '2026-12-24T09:00');
    showsStreak('Streak: 2 workout days');
    await moveTo(phone, '2026-12-25T00:00'); // The 23rd and 24th were both off
    showsStreak('Streak: 1 workout day');
  });

  test('to every other day does not bring back a Streak that every day had broken', async () => {
    const { phone } = await openOn('2026-12-21', ['2026-12-21', '2026-12-22', '2026-12-24']);
    await changeRule('Every day');
    await moveTo(phone, '2026-12-24T09:00');
    showsStreak('Streak: 1 workout day');
    await changeRule('Every other day');
    showsStreak('Streak: 1 workout day'); // Not 3: the 23rd was off under every day
  });

  test('there and back on later days judges each day by its own rule', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-20', '2026-12-22', '2026-12-24', '2026-12-26']);
    await changeRule('Every day');
    await moveTo(phone, '2026-12-25T09:00');
    await changeRule('Every other day');
    await moveTo(phone, '2026-12-27T09:00');
    showsStreak('Streak: 4 workout days'); // The 21st, 23rd and 25th were off, all under every other day
  });

  test('twice in one day leaves only the last choice', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-22', '2026-12-23']);
    await changeRule('Every day', 'Every other day');
    await moveTo(phone, '2026-12-25T09:00');
    showsStreak('Streak: 2 workout days');
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Every other day' })).toBeChecked();
  });

  test('three times in one day leaves only the last choice', async () => {
    const { phone } = await openOn('2026-12-24', ['2026-12-22', '2026-12-23']);
    await changeRule('Every day', 'Every other day', 'Every day');
    await moveTo(phone, '2026-12-25T00:00');
    showsStreak(NONE);
  });

  test('with Settings left open over midnight applies from the new day', async () => {
    const { phone } = await openOn('2026-12-23', ['2026-12-22', '2026-12-24']);
    await openTab('Settings');
    await moveTo(phone, '2026-12-24T00:00:10');
    await choose('radio', 'Every day');
    await openTab('Today');
    showsStreak('Streak: 2 workout days'); // The 23rd was still off under every other day
  });

  test('replaces one made while the clock was ahead', async () => {
    const { phone } = await openOn('2026-12-28', ['2026-12-23', '2026-12-24', '2026-12-28']);
    await changeRule('Every other day');
    await act(async () => phone.changeClockTo('2026-12-24T09:00'));
    await changeRule('Every day');
    await moveTo(phone, '2026-12-30T09:00'); // The 29th was off
    showsStreak(NONE);
  });
});

describe('What counts', () => {
  const bothPlanned = [PUSH_UPS, exercise(3, 1, { type: 'reps', amount: 8, sets: 2 })];

  test('a Session Ended Early counts if an Exercise was finished', async () => {
    const { phone } = await start(bothPlanned);
    await passTime(phone, 4);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('End early');
    await tap('End workout');
    await passTime(phone, 1);
    await tap('Done');
    showsStreak('Streak: 1 workout day');
  });

  test('a Session with no Exercise finished does not count, even with a Set done', async () => {
    const { phone } = await start([...bothPlanned].reverse());
    await passTime(phone, 4);
    await tap('Complete set');
    await passTime(phone, 1);
    await tap('End early');
    await tap('End workout');
    await passTime(phone, 1);
    await tap('Done');
    showsStreak(NONE);
  });

  test('a Session running past midnight counts for the day it started, before it is over too', async () => {
    const plan = { '2026-12-24': { time: null, items: [PUSH_UPS, PLANK] } };
    const phone = fakePhone({ now: '2026-12-24T23:59', stored: storedWith(['2026-12-21', '2026-12-22'], { workouts: plan }) });
    await openApp(phone);
    await tap('Start workout');
    await passTime(phone, 4);
    await tap('Complete exercise');
    await pressBack();
    showsStreak('Streak: 3 workout days');
    await moveTo(phone, '2026-12-25T00:00:01');
    shows('Friday');
    showsStreak('Streak: 3 workout days'); // Only the 23rd was off
    await passTime(phone, 120);
    showsStreak('Streak: 3 workout days');
    expect(Object.keys(saved(phone).sessions)).toEqual(['2026-12-21', '2026-12-22', '2026-12-24']);
  });

  test('adding or removing a Session on a past day corrects the Streak', async () => {
    // Nothing in the app can do either yet, so what is stored is changed instead
    const { phone, app } = await openOn('2026-12-24', ['2026-12-20', '2026-12-23']);
    showsStreak('Streak: 1 workout day');
    await app.close();

    phone.storage.write(storedWith(['2026-12-20', '2026-12-21', '2026-12-23']));
    const again = await openApp(phone);
    showsStreak('Streak: 3 workout days');
    await again.close();

    phone.storage.write(storedWith(['2026-12-20', '2026-12-21']));
    await openApp(phone);
    showsStreak(NONE);
  });
});

test('an update from the version before Streaks keeps the settings, and starts with every other day', async () => {
  const phone = fakePhone({
    now: '2026-12-24T09:00',
    stored: storedWith(['2026-12-22'], {
      settings: {
        units: { distance: 'kilometres', weight: 'pounds' },
        weekStart: 0,
        defaultRest: 90,
        automaticRests: false,
      },
    }),
  });
  await openApp(phone);
  showsStreak('Streak: 1 workout day');
  await changeRule('Every day');
  expect(saved(phone)).toMatchObject({
    version: 9,
    settings: {
      units: { distance: 'kilometres', weight: 'pounds' },
      weekStart: 0,
      defaultRest: 90,
      automaticRests: false,
      streakRules: [
        { from: null, rule: 'every-other-day' },
        { from: '2026-12-24', rule: 'every-day' },
      ],
    },
  });
});
