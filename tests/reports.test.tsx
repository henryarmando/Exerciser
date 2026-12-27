import { act, screen, userEvent } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type, wait } from './openApp';
import { exercise, passTime, planned, PLANK, PUSH_UPS, rest, start } from './sessions';

// In December 2026 the 21st is a Monday and the 24th, today, a Thursday.

const MILE = 1609.344;
const LIBRARY: Record<number, [name: string, category: string]> = {
  1: ['Push-ups', 'Chest'],
  2: ['Plank', 'Abdomen'],
  3: ['Run', 'Cardio'],
  4: ['TRX rows', 'Arms'],
};

/** An Exercise as a Session keeps it: how many Sets were asked for, and what was done in each. */
function done(exerciseId: number, asked: number, sets: object[], changes: object = {}) {
  const [name, category] = LIBRARY[exerciseId];
  const [type] = Object.keys(sets[0] ?? { reps: 0 });
  return {
    ...exercise(100 + exerciseId, exerciseId, { type, amount: 10, sets: asked }),
    name,
    category,
    result: { sets, weight: null },
    skipped: sets.length === 0,
    ...changes,
  };
}

const session = (day: string, minutes: number, items: object[], endedEarly: object | null = null) => ({
  [day]: { day, startedAt: new Date(`${day}T08:00`).getTime(), duration: minutes * 60, endedEarly, items },
});

const HISTORY = {
  ...session('2026-12-24', 20, [
    done(1, 3, [{ reps: 12 }, { reps: 12 }, { reps: 10 }]),
    { ...rest(200, 60), skipped: false },
    done(2, 1, [{ time: 60 }]),
  ]),
  ...session('2026-12-23', 1, [done(4, 3, [])]), // All of it Skipped
  ...session(
    '2026-12-22',
    30,
    [
      done(3, 1, [{ distance: 2 * MILE, time: 1500 }]), // Measured by GPS, so both
      done(1, 3, [{ reps: 10 }, { reps: 8 }]),
      done(4, 2, []),
    ],
    { reason: 'Felt dizzy' },
  ),
  ...session('2026-12-20', 5, [done(1, 2, [{ reps: 20 }])], { reason: null }), // Nothing finished
  ...session('2026-11-30', 10, [done(2, 1, [{ time: 90 }])]),
  ...session('2025-12-31', 25, [done(3, 1, [{ distance: 5000 }])]),
};

const storedWith = (sessions: object, changes: object = {}) =>
  JSON.stringify({ ...JSON.parse(planned()), version: 6, workouts: {}, sessions, sessionInProgress: null, ...changes });

async function openReports(sessions: object = HISTORY, options: Parameters<typeof fakePhone>[0] = {}) {
  const phone = fakePhone({ now: '2026-12-24T18:00', stored: storedWith(sessions), ...options });
  const app = await openApp(phone);
  await openTab('Reports');
  return { phone, app };
}

const says = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();
const saysNot = (label: string | RegExp) => expect(screen.queryByLabelText(label)).toBeNull();
const isAt = (ago: string, dates: string) =>
  expect(screen.getByRole('header', { name: `${ago}, ${dates}` })).toHaveTextContent(ago + dates);
const change = async (from: string, to: string) => {
  await openTab('Settings');
  await choose('radio', to);
  expect(screen.getByRole('radio', { name: from })).not.toBeChecked();
  await openTab('Reports');
};

describe('A period', () => {
  test('starts as this week, with its Streak, Workouts, time, Categories and Exercises', async () => {
    await openReports();
    isAt('This week', '21 to 27 December');
    says('Streak: 2 workout days');
    says('Workouts done: 2');
    says('Total time: 50 minutes');
    says('Chest, 5 sets');
    says('Cardio, 1 set');
    says('Abdomen, 1 set');
    saysNot(/^Arms/); // Only Skipped
    says('Push-ups, 52 reps, 5 sets');
    says('Run, 25 minutes, 2 miles, 1 set');
    says('Plank, 1 minute, 1 set');
    saysNot(/^TRX rows/);
  });

  test('says what the Category breakdown counts', async () => {
    await openReports();
    expect(
      screen.getByText("Counted in sets, because reps, time and distance can't be added together."),
    ).toBeVisible();
  });

  test('can be a day, a month or a year', async () => {
    await openReports();
    await choose('radio', 'Day');
    isAt('Today', 'Thursday 24 December');
    says('Workouts done: 1');
    says('Total time: 20 minutes');
    says('Push-ups, 34 reps, 3 sets');
    saysNot(/^Run/);

    await choose('radio', 'Month');
    isAt('This month', 'December 2026');
    says('Workouts done: 2'); // Nothing was finished on the 20th
    says('Total time: 55 minutes');
    says('Push-ups, 72 reps, 6 sets');
    says('Plank, 1 minute, 1 set');

    await choose('radio', 'Year');
    isAt('This year', '2026');
    says('Workouts done: 3');
    says('Total time: 1 hour 5 minutes');
    expect(screen.getByText('1h 5m')).toBeVisible();
    says('Plank, 2 minutes 30 seconds, 2 sets');
    says('Run, 25 minutes, 2 miles, 1 set');
  });

  test('explains a Workout that is not counted as done, only where there is one', async () => {
    await openReports();
    expect(screen.queryByText(/counts as done once you finish/)).toBeNull();
    await choose('radio', 'Month');
    expect(screen.getByText(/counts as done once you finish/)).toBeVisible();
  });
});

describe('Looking back', () => {
  test('goes to earlier periods and back again, but never past today', async () => {
    await openReports();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
    await tap('Previous week');
    isAt('Last week', '14 to 20 December');
    says('Push-ups, 20 reps, 1 set');
    says('Workouts done: 0');
    await tap('Previous week');
    isAt('2 weeks ago', '7 to 13 December');
    await tap('Previous week');
    isAt('3 weeks ago', '30 November to 6 December');
    says('Total time: 10 minutes');

    await tap('Next week');
    await tap('Next week');
    await tap('Next week');
    isAt('This week', '21 to 27 December');
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
  });

  test('stops at the first Session, also when that is in an earlier year', async () => {
    await openReports();
    await choose('radio', 'Year');
    await tap('Previous year');
    isAt('Last year', '2025');
    says('Run, 3.11 miles, 1 set');
    expect(screen.getByRole('button', { name: 'Previous year' })).toBeDisabled();

    await choose('radio', 'Month');
    isAt('12 months ago', 'December 2025');
    await choose('radio', 'Week');
    isAt('51 weeks ago', '29 December 2025 to 4 January 2026');
    says('Total time: 25 minutes');
    await choose('radio', 'Day');
    // The last day of the month that was looked at
    isAt('358 days ago', 'Wednesday 31 December 2025');
  });

  test('another kind of period stays at the same time', async () => {
    await openReports();
    await choose('radio', 'Month');
    await tap('Previous month');
    isAt('Last month', 'November 2026');
    await choose('radio', 'Day');
    isAt('24 days ago', 'Monday 30 November');
    await choose('radio', 'Week');
    isAt('3 weeks ago', '30 November to 6 December');
  });

  test('shows the Streak there was at the end of the period', async () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-11', '2026-12-13', '2026-12-14', '2026-12-24'];
    await openReports(Object.assign({}, ...days.map((day) => session(day, 10, [done(1, 1, [{ reps: 10 }])]))));
    says('Streak: 1 workout day');
    await tap('Previous week');
    says('Streak at the end: none');
    await tap('Previous week');
    says('Streak at the end: 2 workout days'); // The 11th and 13th. The 9th and 10th were both off
  });

  test('leap years and short months have the right days', async () => {
    await openReports(
      {
        ...session('2028-02-29', 10, [done(1, 1, [{ reps: 7 }])]),
        ...session('2028-01-31', 10, [done(1, 1, [{ reps: 5 }])]),
      },
      { now: '2028-03-31T09:00' },
    );
    await choose('radio', 'Month');
    await tap('Previous month');
    isAt('Last month', 'February 2028');
    says('Push-ups, 7 reps, 1 set');
    await tap('Previous month');
    isAt('2 months ago', 'January 2028');
    says('Push-ups, 5 reps, 1 set');
  });

  test('today moves on by itself, also while an earlier period stays put', async () => {
    const { phone } = await openReports();
    await choose('radio', 'Day');
    await act(async () => phone.moveClockTo('2026-12-25T00:00'));
    isAt('Today', 'Friday 25 December');
    await tap('Previous day');
    isAt('Yesterday', 'Thursday 24 December');
    await act(async () => phone.moveClockTo('2026-12-27T00:00'));
    isAt('3 days ago', 'Thursday 24 December');
  });

  test('days still to come, by a clock that was set back, do not count yet', async () => {
    await openReports(HISTORY, { now: '2026-12-22T12:00' });
    says('Workouts done: 1');
    says('Push-ups, 18 reps, 2 sets');
  });
});

describe('Settings', () => {
  test('the week starts on the chosen day', async () => {
    await openReports();
    await change('Monday', 'Sunday');
    isAt('This week', '20 to 26 December');
    says('Push-ups, 72 reps, 6 sets');
    await change('Sunday', 'Saturday');
    isAt('This week', '19 to 25 December');
  });

  test('distances are in the chosen units', async () => {
    await openReports();
    await change('Miles', 'Kilometres');
    says('Run, 25 minutes, 3.22 kilometres, 1 set');
  });
});

describe('Exercises', () => {
  test('one that was renamed is a single row, and a deleted one is still there', async () => {
    await openReports({
      ...HISTORY,
      ...session('2026-12-21', 5, [done(1, 1, [{ reps: 8 }], { name: 'Press-ups' })]),
    });
    says('Push-ups, 60 reps, 6 sets');
    saysNot(/^Press-ups/);

    await openTab('Exercises');
    await tap('Push-ups');
    await type('Name', 'Floor press');
    await tap('Save');
    await openTab('Reports');
    says('Floor press, 60 reps, 6 sets');

    await openTab('Exercises');
    await tap('Floor press');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Reports');
    says('Floor press, 60 reps, 6 sets, no longer in your library');
    says('Chest, 6 sets');
  });

  test('changing the Category of an Exercise leaves the breakdown of past Sessions alone', async () => {
    await openReports();
    await openTab('Exercises');
    await tap('Push-ups');
    await choose('radio', 'Arms');
    await tap('Save');
    await openTab('Reports');
    says('Chest, 5 sets');
    saysNot(/^Arms/);
  });

  test('large totals are easy to read', async () => {
    await openReports(session('2026-12-24', 200, [done(1, 2, [{ reps: 900 }, { reps: 1100 }]), done(2, 1, [{ time: 11000 }])]));
    says('Push-ups, 2,000 reps, 2 sets');
    says('Plank, 3 hours 3 minutes, 1 set');
    says('Total time: 3 hours 20 minutes');
    expect(screen.getByText('3h 20m')).toBeVisible();
  });
});

describe('Workouts carried out with the app', () => {
  test('add what was really done, and one that Ended Early is listed with its reason', async () => {
    const { phone } = await start([PLANK, exercise(2, 1, { type: 'reps', amount: 10, sets: 3 }, 0), exercise(4, 4, { type: 'reps', amount: 5 })]);
    await passTime(phone, 64);
    await tap('Complete set');
    await passTime(phone, 1);
    await tap('End early');
    await type('Reason', 'Sore wrist');
    await tap('End workout');
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Reports');
    says('Streak: 1 workout day');
    says('Workouts done: 1');
    says('Total time: 1 minute 5 seconds');
    says('Plank, 1 minute, 1 set');
    says('Push-ups, 10 reps, 1 set');
    saysNot(/^TRX rows/);
    says('Thursday 24 December. Sore wrist. 1 of 3 exercises finished');
  });

  test('one still going on is added once it is over', async () => {
    const { phone } = await start([PLANK, PUSH_UPS]);
    await passTime(phone, 64);
    await pressBack();
    await openTab('Reports');
    expect(screen.getByText('Nothing to report yet')).toBeVisible();
    await openTab('Today');
    await tap('Return to workout');
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');
    await openTab('Reports');
    says('Workouts done: 1');
  });
});

describe('Ended Early', () => {
  test('lists the newest first, with or without a reason, and only those of the period', async () => {
    await openReports();
    says('Tuesday 22 December. Felt dizzy. 1 of 3 exercises finished');
    saysNot(/^Sunday 20 December/);
    await choose('radio', 'Month');
    const all = screen.getAllByLabelText(/exercises? finished$/).map((row) => row.props.accessibilityLabel);
    expect(all).toEqual([
      'Tuesday 22 December. Felt dizzy. 1 of 3 exercises finished',
      'Sunday 20 December. No reason given. 0 of 1 exercise finished',
    ]);
    await choose('radio', 'Day');
    expect(screen.queryByRole('header', { name: 'Ended early' })).toBeNull();
  });

  test('is listed even if nothing was done', async () => {
    await openReports(session('2026-12-24', 1, [done(1, 1, [], { skipped: false })], { reason: 'Unwell' }));
    says('Thursday 24 December. Unwell. 0 of 1 exercise finished');
    expect(screen.getByText('Nothing done this week yet')).toBeVisible();
    saysNot(/^Total time/);
  });
});

describe('Little or no data', () => {
  test('explains what will appear', async () => {
    await openReports({});
    expect(screen.getByText('Nothing to report yet')).toBeVisible();
    expect(screen.getByText(/you'll see your streak, your workout time, what you worked on/)).toBeVisible();
    expect(screen.queryByRole('radio', { name: 'Week' })).toBeNull();
  });

  test('a Workout that was only Skipped is still nothing', async () => {
    await openReports(session('2026-12-23', 1, [done(4, 3, [])]));
    expect(screen.getByText('Nothing to report yet')).toBeVisible();
  });

  test('says it is just the start until the third Workout', async () => {
    const day = (date: number) => session(`2026-12-${date}`, 10, [done(1, 1, [{ reps: 10 }])]);
    const { app } = await openReports({ ...day(22), ...day(23) });
    expect(screen.getByText(/^This is just the start/)).toBeVisible();
    await app.close();
    await openReports({ ...day(22), ...day(23), ...day(24) });
    expect(screen.queryByText(/^This is just the start/)).toBeNull();
  });

  test('a period without anything says so kindly', async () => {
    await openReports();
    await tap('Previous week');
    await tap('Previous week');
    expect(screen.getByText('Nothing done in this week')).toBeVisible();
    saysNot(/^Workout time/);
  });
});

describe('The chart of workout time', () => {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

  test('tells a screen reader every amount', async () => {
    await openReports();
    says('Workout time by day. Tuesday 22 December, 30 minutes. Thursday 24 December, 20 minutes.');
    await choose('radio', 'Year');
    says('Workout time by month. November 2026, 10 minutes. December 2026, 55 minutes.');
    await choose('radio', 'Day');
    saysNot(/^Workout time/);
  });

  test('writes out the highest column, or the one that is tapped', async () => {
    await openReports();
    const seen = () => screen.getByLabelText(/^Workout time by day/);
    expect(seen()).toHaveTextContent(/^30 minutesTuesday 22 December/);
    await user.press(screen.getByText('Thu', { includeHiddenElements: true }));
    expect(seen()).toHaveTextContent(/^20 minutesThursday 24 December/);
    await user.press(screen.getByText('Wed', { includeHiddenElements: true }));
    expect(seen()).toHaveTextContent(/^NothingWednesday 23 December/);
  });

  test('days are in the order of the week', async () => {
    await openReports();
    await change('Monday', 'Sunday');
    expect(screen.getByLabelText(/^Workout time by day/)).toHaveTextContent(/SunMonTueWedThuFriSat$/);
  });
});

describe('Motion', () => {
  /** Where the bars of the charts are, as their animated styles say. */
  const bars = () => JSON.stringify(screen.getAllByTestId('bar').map((bar) => bar.props.jestAnimatedStyle.value));

  test('charts grow when Reports opens and when the period changes', async () => {
    await openReports(HISTORY, { reducedMotion: false });
    const first = bars();
    await wait(200);
    expect(bars()).not.toBe(first);
    await wait(1000);
    const grown = bars();
    await wait(1000);
    expect(bars()).toBe(grown);

    await choose('radio', 'Month');
    const month = bars();
    await wait(1000);
    expect(bars()).not.toBe(month);
  });

  test('with reduced motion they are simply there', async () => {
    await openReports();
    const first = bars();
    expect(first).toContain('"translateY":0');
    expect(first).toContain('"translateX":"0%"');
    await wait(1000);
    expect(bars()).toBe(first);
  });
});

test('a year with a Workout every day for ten years opens quickly', async () => {
  const sessions: Record<string, object> = {};
  for (let index = 0; index < 3650; index++) {
    const day = new Date(Date.UTC(2017, 0, 1 + index)).toISOString().slice(0, 10);
    const items = [1, 2, 3, 4, 1, 2, 3, 4].map((id) => done(id, 3, [{ reps: 10 }, { reps: 10 }, { reps: 10 }]));
    Object.assign(sessions, session(day, 30, items));
  }
  await openReports(sessions);
  const before = performance.now();
  await choose('radio', 'Year');
  const milliseconds = performance.now() - before;
  says('Push-ups, 21,480 reps, 2,148 sets'); // 358 days, up to today
  expect(milliseconds).toBeLessThan(3000); // Far more than it takes, as this may run on a busy computer
});
