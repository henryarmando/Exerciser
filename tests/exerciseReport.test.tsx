import { act, screen, userEvent } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type, wait } from './openApp';
import { exercise, passTime, planned, start } from './sessions';

// In December 2026 the 21st is a Monday and the 24th, today, a Thursday.

const MILE = 1609.344;
const POUND = 0.45359237;
const NAMES: Record<number, string> = { 1: 'Push-ups', 2: 'Plank', 3: 'Run', 4: 'TRX rows' };

const doing = (exerciseId: number, sets: object[], weight: number | null = null, asked = sets.length) => ({
  ...exercise(100 + exerciseId, exerciseId, { type: Object.keys(sets[0] ?? { reps: 0 })[0], amount: 10, sets: asked, weight }),
  name: NAMES[exerciseId],
  category: 'Chest',
  result: { sets, weight },
  skipped: sets.length === 0,
});

/** Finished Sessions, by day. */
const sessions = (days: Record<string, object[]>) =>
  Object.fromEntries(
    Object.entries(days).map(([day, items]) => [
      day,
      { day, startedAt: new Date(`${day}T08:00`).getTime(), duration: 600, endedEarly: null, items },
    ]),
  );

const pushUps = (...reps: number[]) => [doing(1, reps.map((count) => ({ reps: count })))];

async function openReport(
  name: string,
  days: Record<string, object[]>,
  { period, ...options }: { period?: 'Day' | 'Month' | 'Year' } & Parameters<typeof fakePhone>[0] = {},
) {
  const stored = JSON.stringify({
    ...JSON.parse(planned()),
    version: 6,
    workouts: {},
    sessions: sessions(days),
    sessionInProgress: null,
  });
  const phone = fakePhone({ now: '2026-12-24T18:00', stored, ...options });
  const app = await openApp(phone);
  await openTab('Reports');
  if (period) await choose('radio', period);
  await openRow(name);
  return { phone, app };
}

const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
const openRow = (name: string) => user.press(screen.getByRole('button', { name: new RegExp(`^${name}, `) }));

const says = (label: string | RegExp) => expect(screen.getByLabelText(label)).toBeVisible();
const saysNot = (label: string | RegExp) => expect(screen.queryByLabelText(label)).toBeNull();
const growth = (type = 'Reps') =>
  screen.getByLabelText(new RegExp(`^Growth in ${type.toLowerCase()}\\. `)).props.accessibilityLabel.replace(/^Growth in \w+\. /, '');

describe("An Exercise's own page", () => {
  test('opens from its row in Reports and goes back there', async () => {
    await openReport('Push-ups', { '2026-12-22': pushUps(10, 8), '2026-12-24': [...pushUps(12), doing(2, [{ time: 60 }])] });
    expect(screen.getByRole('header', { name: 'Push-ups' })).toBeVisible();
    says('Reps, this week: 30 reps');
    says('Reps by day. Tuesday 22 December, 18 reps. Thursday 24 December, 12 reps.');
    saysNot(/^Time/);
    await tap('Back');
    says('Plank, 1 minute, 1 set');
  });

  test('has a chart for each Tracking Type that was used, and only those', async () => {
    await openReport('Run', {
      '2026-12-22': [doing(3, [{ distance: 2 * MILE, time: 1500 }])],
      '2026-12-23': [doing(3, [{ distance: MILE }])],
    });
    says('Distance, this week: 3 miles');
    says('Distance by day. Tuesday 22 December, 2 miles. Wednesday 23 December, 1 mile.');
    says('Time, this week: 25 minutes');
    says('Time by day. Tuesday 22 December, 25 minutes.');
    saysNot(/^Reps/);
  });

  test('opens on the period that Reports was showing, or the week of a single day', async () => {
    const days = { '2025-06-10': pushUps(5), '2026-12-22': pushUps(10) };
    const { app } = await openReport('Push-ups', days, { period: 'Year' });
    says('Reps by month. December 2026, 10 reps.');
    await tap('Previous year');
    says('Reps by month. June 2025, 5 reps.');
    await pressBack();
    says('Push-ups, 10 reps, 1 set');
    await tap('Previous year');
    await openRow('Push-ups');
    says('Last year, 2025');
    await app.close();

    await openReport('Push-ups', { ...days, '2026-12-24': pushUps(7) }, { period: 'Day' });
    says('This week, 21 to 27 December');
    expect(screen.queryByRole('radio', { name: 'Day' })).toBeNull();
  });

  test('a period without it says so', async () => {
    await openReport('Push-ups', { '2026-12-01': pushUps(9), '2026-12-22': pushUps(10) });
    await tap('Previous week');
    says('Reps, last week: nothing');
    saysNot(/^Reps by day/);
  });

  test('explains what will appear if nothing is left of it', async () => {
    const { phone } = await openReport('Push-ups', { '2026-12-22': pushUps(10) });
    await act(async () => phone.moveClockTo('2026-12-20T09:00')); // The clock was set back to before it
    expect(screen.getByText('Nothing done yet')).toBeVisible();
    expect(screen.queryByRole('header', { name: 'Personal bests' })).toBeNull();
  });

  test('a deleted Exercise still has its page', async () => {
    await openReport('Push-ups', { '2026-12-22': pushUps(10) });
    await tap('Back');
    await openTab('Exercises');
    await tap('Push-ups');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Reports');
    await openRow('Push-ups');
    expect(screen.getByText('No longer in your library')).toBeVisible();
    says('Reps, this week: 10 reps');
    says('Most reps in one set, 10 reps, Tuesday 22 December');
  });
});

describe('Growth', () => {
  test('compares the week up to today with the same days of last week', async () => {
    await openReport('Push-ups', {
      '2026-12-15': pushUps(20),
      '2026-12-17': pushUps(10),
      '2026-12-18': pushUps(500), // After the same point
      '2026-12-22': pushUps(20),
      '2026-12-24': pushUps(28),
    });
    expect(growth()).toBe(
      'More so far than last week. 18 reps more. It was 30 reps by the same point last week. ' +
        'Comparing 21 to 24 December with 14 to 17 December',
    );
  });

  test('counts today only once the Exercise was done today', async () => {
    const days = { '2026-12-16': pushUps(20), '2026-12-17': pushUps(100), '2026-12-22': pushUps(20) };
    const { app } = await openReport('Push-ups', days);
    expect(growth()).toBe(
      'About the same so far as last week. It was 20 reps by the same point last week. ' +
        'Comparing 21 to 23 December with 14 to 16 December',
    );
    await app.close();
    await openReport('Push-ups', { ...days, '2026-12-24': pushUps(20) });
    expect(growth()).toBe(
      "Less so far than last week. 80 reps fewer. It was 120 reps by the same point last week. There's still time this week. " +
        'Comparing 21 to 24 December with 14 to 17 December',
    );
  });

  test('waits on the first day of a period until the Exercise is done', async () => {
    const { phone } = await openReport('Push-ups', { '2026-12-14': pushUps(20), '2026-12-22': pushUps(20) });
    await act(async () => phone.moveClockTo('2026-12-28T09:00'));
    expect(growth()).toBe('This week has just begun. Once you do this exercise, you can see how the two weeks compare.');
  });

  test('follows the chosen start of the week', async () => {
    const days = { '2026-12-13': pushUps(30), '2026-12-20': pushUps(50) };
    const { app } = await openReport('Push-ups', days, { period: 'Month' });
    await choose('radio', 'Week');
    says('Reps, this week: nothing');
    await tap('Back');
    await openTab('Settings');
    await choose('radio', 'Sunday');
    await openTab('Reports');
    await openRow('Push-ups');
    await choose('radio', 'Week');
    expect(growth()).toBe(
      'More so far than last week. 20 reps more. It was 30 reps by the same point last week. ' +
        'Comparing 20 to 23 December with 13 to 16 December',
    );
    await app.close();
  });

  test('a longer month is compared with the whole of a shorter one', async () => {
    await openReport(
      'Push-ups',
      { '2027-02-28': pushUps(40), '2027-03-31': pushUps(40) },
      { now: '2027-03-31T20:00', period: 'Month' },
    );
    expect(growth()).toMatch(/^About the same so far as last month\. .* Comparing 1 to 31 March with 1 to 28 February$/);
  });

  test('a leap day is compared with the end of February, and later days with the same date', async () => {
    const days = { '2027-02-28': pushUps(10), '2027-03-01': pushUps(10), '2028-02-29': pushUps(30) };
    const { phone } = await openReport('Push-ups', days, { now: '2028-02-29T20:00', period: 'Year' });
    expect(growth()).toBe(
      'More so far than last year. 20 reps more. It was 10 reps by the same point last year. ' +
        'Comparing 1 January to 29 February with 1 January to 28 February 2027',
    );
    await act(async () => phone.moveClockTo('2028-03-02T09:00'));
    expect(growth()).toMatch(/10 reps more\. .* Comparing 1 January to 1 March with 1 January to 1 March 2027$/);
  });

  test('an earlier period is compared whole with the whole one before it', async () => {
    await openReport(
      'Push-ups',
      { '2026-10-31': pushUps(60), '2026-11-30': pushUps(20), '2026-12-22': pushUps(5) },
      { period: 'Month' },
    );
    await tap('Previous month');
    expect(growth()).toBe(
      'Less than the month before. 40 reps fewer. It was 60 reps the month before. A lighter month is part of it too. ' +
        'Comparing 1 to 30 November with 1 to 31 October',
    );
  });

  test('says when there is nothing earlier to compare with', async () => {
    const { app } = await openReport('Push-ups', { '2026-12-22': pushUps(10), '2026-12-24': pushUps(10) });
    expect(growth()).toBe(
      "Nothing to compare with yet. You hadn't tracked reps for this exercise by the same point last week.",
    );
    await app.close();
    // It was first done last week, but only after the same point
    await openReport('Push-ups', { '2026-12-19': pushUps(10), '2026-12-22': pushUps(10) });
    expect(growth()).toMatch(/^Nothing to compare with yet/);
    await tap('Previous week');
    expect(growth()).toBe("Nothing to compare with. You hadn't tracked reps for this exercise the week before.");
  });

  test('says so when an earlier period had nothing in it', async () => {
    await openReport('Push-ups', { '2026-12-01': pushUps(10), '2026-12-22': pushUps(10) });
    expect(growth()).toMatch(/^More so far than last week\. It was nothing by the same point last week\. Comparing/);
    await tap('Previous week');
    expect(growth()).toMatch(/^Nothing in either week\. Comparing/);
  });

  test('is about the same within a twentieth', async () => {
    const { app } = await openReport('Push-ups', { '2026-12-14': pushUps(200), '2026-12-22': pushUps(210) });
    expect(growth()).toMatch(/^About the same/);
    await app.close();
    const second = await openReport('Push-ups', { '2026-12-14': pushUps(200), '2026-12-22': pushUps(211) });
    expect(growth()).toMatch(/^More .* 11 reps more/);
    await second.app.close();
    await openReport('Push-ups', { '2026-12-14': pushUps(200), '2026-12-22': pushUps(189) });
    expect(growth()).toMatch(/^Less .* 11 reps fewer/);
  });

  test('is given for each Tracking Type, and a few metres or seconds are no difference', async () => {
    await openReport('Run', {
      '2026-12-15': [doing(3, [{ distance: 100, time: 30 }])],
      '2026-12-22': [doing(3, [{ distance: 140, time: 40 }])],
    });
    expect(growth('Distance')).toMatch(/^About the same/);
    expect(growth('Time')).toMatch(/^More .* 10 seconds more\. It was 30 seconds/);
  });

  test('is a shape as well as words', async () => {
    await openReport('Push-ups', { '2026-12-14': pushUps(10), '2026-12-22': pushUps(30) });
    expect(screen.getByTestId('growth more')).toBeVisible();
  });
});

describe('Personal Bests', () => {
  test('are the best of all time, with the day they were first reached', async () => {
    await openReport('Push-ups', {
      '2025-12-31': pushUps(25, 10),
      '2026-12-22': pushUps(25),
      '2026-12-24': pushUps(24, 24),
    });
    says('Most reps in one set, 25 reps, Wednesday 31 December 2025');
    saysNot(/^(Longest|Fastest|Heaviest)/);
  });

  test('of a run are its longest time and distance, and its fastest mile or kilometre', async () => {
    await openReport('Run', {
      '2026-12-20': [doing(3, [{ distance: 0.5 * MILE, time: 180 }])], // Too short for a mile, not for a kilometre
      '2026-12-21': [doing(3, [{ distance: 3 * MILE, time: 1500 }])],
      '2026-12-22': [doing(3, [{ distance: MILE, time: 510 }])],
      '2026-12-23': [doing(3, [{ time: 2400 }])], // Not known how far
      '2026-12-24': [doing(3, [{ distance: 5 * MILE }])], // Not known how fast
    });
    says('Longest distance, 5 miles, Thursday 24 December');
    says('Longest time, 40 minutes, Wednesday 23 December');
    says('Fastest mile, 8 minutes 20 seconds, Monday 21 December');
    expect(
      screen.getByText('The fastest mile is the average over a whole set of at least 1 mile, not the quickest mile within it.'),
    ).toBeVisible();

    await tap('Back');
    await openTab('Settings');
    await choose('radio', 'Kilometres');
    await openTab('Reports');
    await openRow('Run');
    // 1,500 seconds over 4.828 km. The half mile is only 0.8 km.
    says('Fastest kilometre, 5 minutes 11 seconds, Monday 21 December');
    says('Longest distance, 8.05 kilometres, Thursday 24 December');
  });

  test('a mile measured a few metres short, which shows as 1 mile, is a mile', async () => {
    await openReport('Run', { '2026-12-22': [doing(3, [{ distance: 1604, time: 480 }])] });
    says('Fastest mile, 8 minutes 2 seconds, Tuesday 22 December');
  });

  test('without a long enough run there is no fastest mile', async () => {
    await openReport('Run', { '2026-12-22': [doing(3, [{ distance: 1500, time: 300 }])] });
    says(/^Longest distance/);
    saysNot(/^Fastest/);
    expect(screen.queryByText(/The fastest mile is/)).toBeNull();
  });

  test('follow a Result that is corrected', async () => {
    const { phone } = await start([exercise(2, 1, { type: 'reps', amount: 10, weight: 20 * POUND })]);
    await passTime(phone, 4);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Reports');
    await openRow('Push-ups');
    says('Most reps in one set, 10 reps, Thursday 24 December');
    says('Heaviest weight, 20 pounds, Thursday 24 December');
    await tap('Back');

    await openTab('Calendar');
    await user.press(screen.getByRole('button', { name: /^Thursday 24 December/ }));
    await user.press(screen.getByRole('button', { name: 'Push-ups, 10 reps with 20 pounds' }));
    await type('Number of reps', '14');
    await type('Weight in pounds', '25');
    await tap('Save');
    await tap('Back');
    await openTab('Reports');
    await openRow('Push-ups');
    says('Most reps in one set, 14 reps, Thursday 24 December');
    says('Heaviest weight, 25 pounds, Thursday 24 December');
  });
});

test('a run logged by hand counts, with both its distance and its time', async () => {
  await openReport('Push-ups', { '2026-12-22': pushUps(10) });
  await tap('Back');
  await openTab('Calendar');
  await user.press(screen.getByRole('button', { name: /^Wednesday 23 December/ }));
  await tap('Log by hand');
  await tap('Add exercise');
  await tap('Run');
  await type('Miles', '2');
  await type('Minutes', '17');
  await tap('Save');
  await tap('Save');
  await tap('Back');
  await openTab('Reports');
  await openRow('Run');
  says('Distance, this week: 2 miles');
  says('Time, this week: 17 minutes');
  says('Longest distance, 2 miles, Wednesday 23 December');
  says('Fastest mile, 8 minutes 30 seconds, Wednesday 23 December');
  says('Wednesday 23 December, 2 miles in 17 minutes');
});

describe('Weight and history', () => {
  const DAYS = {
    '2026-12-08': [doing(4, [{ reps: 12 }], 15 * POUND)],
    '2026-12-21': [doing(4, [{ reps: 10 }, { reps: 8 }], 20 * POUND, 3), doing(4, [], 90 * POUND, 1)],
    '2026-12-23': [doing(4, [{ reps: 10 }, { reps: 10 }], 25 * POUND), doing(4, [{ reps: 6 }])],
  };

  test('shows the weight of each time, newest first, and how it changed', async () => {
    await openReport('TRX rows', DAYS);
    const rows = screen.getAllByLabelText(/^(Mon|Tues|Wednes)day \d+ December, /).map((row) => row.props.accessibilityLabel);
    expect(rows).toEqual([
      'Wednesday 23 December, 2 sets of 10 with 25 pounds',
      'Wednesday 23 December, 6 reps',
      'Monday 21 December, 10, 8 reps with 20 pounds, 2 of 3 sets',
    ]);
    says('Heaviest weight by day. Monday 21 December, 20 pounds. Wednesday 23 December, 25 pounds.');
    says('Heaviest weight, 25 pounds, Wednesday 23 December');
  });

  test('is in kilograms if chosen', async () => {
    await openReport('TRX rows', { '2026-12-22': [doing(4, [{ reps: 10 }], 12.5)] });
    await tap('Back');
    await openTab('Settings');
    await choose('radio', 'Kilograms');
    await openTab('Reports');
    await openRow('TRX rows');
    says('Heaviest weight, 12.5 kilograms, Tuesday 22 December');
    says('Tuesday 22 December, 10 reps with 12.5 kilograms');
  });

  test('without weights there is no chart of them', async () => {
    await openReport('Push-ups', { '2026-12-22': pushUps(10) });
    saysNot(/^Heaviest weight/);
    expect(screen.queryByRole('header', { name: 'Weight' })).toBeNull();
  });

  test('a long history is shown in full when asked for', async () => {
    const days = Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [`2026-12-${String(index + 10)}`, pushUps(index + 1)]),
    );
    await openReport('Push-ups', days, { period: 'Month' });
    saysNot('Friday 11 December, 2 reps');
    says('Saturday 12 December, 3 reps');
    await tap('Show all 12');
    says('Thursday 10 December, 1 rep');
  });
});

describe('Motion', () => {
  const bars = () => JSON.stringify(screen.getAllByTestId('bar').map((bar) => bar.props.jestAnimatedStyle.value));

  test('the charts grow, unless the phone asks for reduced motion', async () => {
    const days = { '2026-12-22': pushUps(10) };
    const { app } = await openReport('Push-ups', days, { reducedMotion: false });
    const first = bars();
    await wait(1000);
    expect(bars()).not.toBe(first);
    await app.close();
    await openReport('Push-ups', days);
    expect(bars()).toContain('"translateY":0');
  });
});
