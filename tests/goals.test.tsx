import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type, wait } from './openApp';
import { exercise, passTime, planned, PLANK, PUSH_UPS, RUN, saved, start } from './sessions';

// In December 2026 the 21st is a Monday and the 24th, today, a Thursday.

const MILE = 1609.344;
const NAMES: Record<number, [name: string, category: string]> = {
  1: ['Push-ups', 'Chest'],
  2: ['Plank', 'Abdomen'],
  3: ['Run', 'Cardio'],
};

/** A finished Session of one Exercise, with what was done in each Set. */
function session(day: string, exerciseId: number, ...sets: object[]) {
  const [name, category] = NAMES[exerciseId];
  const [measure, amount] = Object.entries(sets[0])[0];
  const item = {
    ...exercise(7, exerciseId, { type: measure, amount, sets: sets.length }),
    name,
    category,
    result: { sets, weight: null },
    skipped: false,
  };
  return { [day]: { day, startedAt: new Date(`${day}T08:00`).getTime(), duration: 600, endedEarly: null, items: [item] } };
}

const storedWith = (sessions: object, workouts: object = {}) =>
  JSON.stringify({ ...JSON.parse(planned()), version: 6, workouts, sessions, sessionInProgress: null });

async function open(sessions: object = {}, options: Parameters<typeof fakePhone>[0] = {}) {
  const phone = fakePhone({ now: '2026-12-24T18:00', stored: storedWith(sessions), ...options });
  const app = await openApp(phone);
  return { phone, app };
}

/** Its page in Reports, reached through the library, so it needn't ever have been done. */
async function openPage(name: string) {
  await openTab('Exercises');
  await tap(name);
  await tap('Goals and progress');
}

async function leavePage() {
  await tap('Back');
  await tap('Cancel');
}

async function setGoal(every: 'Week' | 'Month' | 'Year', amounts: Record<string, string>, trackingType?: string) {
  await tap('Set a goal');
  await choose('radio', every);
  if (trackingType) await choose('radio', trackingType);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  await tap('Save');
}

/** From the Goals tab. */
async function addGoal(name: string, every: 'Week' | 'Month' | 'Year', amounts: Record<string, string>) {
  await tap('Add goal');
  await tap(name);
  await choose('radio', every);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  await tap('Save');
}

const isButton = (name: string) => expect(screen.getByRole('button', { name })).toBeVisible();
const says = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();
const saysNot = (label: string | RegExp) => expect(screen.queryByLabelText(label)).toBeNull();
const shows = (text: string | RegExp) => expect(screen.getByText(text)).toBeVisible();
const showsNot = (text: string | RegExp) => expect(screen.queryByText(text)).toBeNull();
const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));
/** The past periods listed, from top to bottom. */
const past = () => screen.queryAllByLabelText(/, (not )?met$/).map((row) => row.props.accessibilityLabel);

const THIS_WEEK = {
  ...session('2026-12-20', 1, { reps: 5 }), // Sunday, last week
  ...session('2026-12-21', 1, { reps: 30 }, { reps: 22 }),
};

describe('Setting a Goal', () => {
  test('counts what was already done in the week, and is kept after reopening', async () => {
    const { phone, app } = await open(THIS_WEEK);
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    isButton('Weekly, 52 of 100 reps, 48 reps to go');
    await app.close();

    await openApp(phone);
    await openPage('Push-ups');
    isButton('Weekly, 52 of 100 reps, 48 reps to go');
  });

  test('works for an Exercise that was never done, and shows in Reports before the first Workout', async () => {
    await open();
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    isButton('Weekly, 0 of 100 reps, 100 reps to go');
    await leavePage();
    await openTab('Reports');
    isButton('Push-ups, 0 of 100 reps, 100 reps to go');
  });

  test('one Exercise can have several: weekly, monthly and yearly, and in each Tracking Type', async () => {
    await open({
      ...session('2026-01-05', 3, { distance: 10 * MILE, time: 5400 }),
      ...session('2026-12-02', 3, { distance: 3 * MILE }),
      ...session('2026-12-22', 3, { distance: 2.5 * MILE, time: 1500 }),
    });
    await openPage('Run');
    await setGoal('Year', { Miles: '500' }, 'Distance');
    await setGoal('Week', { Miles: '5' }, 'Distance');
    await setGoal('Month', { Miles: '20' }, 'Distance');
    await setGoal('Week', { Hours: '1', Minutes: '30' }, 'Time');
    const goals = screen.getAllByRole('button', { name: / of / }).map((goal) => goal.props.accessibilityLabel);
    expect(goals).toEqual([
      'Weekly, 25 minutes of 1 hour 30 minutes, 1 hour 5 minutes to go',
      'Weekly, 2.5 of 5 miles, 2.5 miles to go',
      'Monthly, 5.5 of 20 miles, 14.5 miles to go',
      'Yearly, 15.5 of 500 miles, 484.5 miles to go',
    ]);
  });

  test('can be as large as a year of training', async () => {
    await open();
    await openPage('Push-ups');
    await setGoal('Year', { 'Number of reps': '20000' });
    isButton('Yearly, 0 of 20,000 reps, 20,000 reps to go');
    await leavePage();
    await openPage('Plank');
    await setGoal('Year', { Hours: '250', Minutes: '' });
    isButton('Yearly, 0 seconds of 250 hours, 250 hours to go');
  });

  test('says what is missing', async () => {
    await open();
    await openPage('Push-ups');
    await tap('Set a goal');
    await tap('Save');
    shows('To save, add the reps.');
  });

  test('the same kind twice changes the first, and says so', async () => {
    await open(THIS_WEEK);
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    await tap('Set a goal');
    showsNot(/^You already have/);
    await choose('radio', 'Week');
    shows('You already have this one, at 100 reps. Saving changes it.');
    await type('Number of reps', '60');
    await tap('Save');
    isButton('Weekly, 52 of 60 reps, 8 reps to go');
    saysNot(/of 100 reps/);
  });

  test('is typed and shown in the chosen units, and comes back as it was typed', async () => {
    await open(session('2026-12-22', 3, { distance: 5000 }));
    await openPage('Run');
    await setGoal('Week', { Miles: '3.1' });
    isButton('Weekly, 3.11 of 3.1 miles, reached, with 0.01 miles more');
    await tap('Weekly, 3.11 of 3.1 miles, reached, with 0.01 miles more');
    expect(screen.getByLabelText('Miles')).toHaveDisplayValue('3.1');
    await tap('Cancel');
    await leavePage();
    await openTab('Settings');
    await choose('radio', 'Kilometres');
    await openPage('Run');
    isButton('Weekly, 5 of 4.99 kilometres, reached, with 0.01 kilometres more');
  });
});

describe('Progress', () => {
  test('past the Goal, says how much more, and tells a screen reader it is full', async () => {
    await open(THIS_WEEK);
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '40' });
    const goal = screen.getByRole('button', { name: 'Weekly, 52 of 40 reps, reached, with 12 reps more' });
    expect(goal).toHaveAccessibilityValue({ min: 0, max: 100, now: 100 });
    shows('✓');
    await tap('Weekly, 52 of 40 reps, reached, with 12 reps more');
    await type('Number of reps', '104');
    await tap('Save');
    expect(screen.getByRole('button', { name: /^Weekly/ })).toHaveAccessibilityValue({ min: 0, max: 100, now: 50 });
    showsNot('✓');
  });

  test('many small distances reach the amount they add up to', async () => {
    const runs = Array.from({ length: 6 }, () => ({ distance: 0.7 * MILE })); // Adds up to a hair less than 4.2 miles
    await open(session('2026-12-22', 3, ...runs));
    await openPage('Run');
    await setGoal('Week', { Miles: '4.2' });
    isButton('Weekly, 4.2 of 4.2 miles, reached');
  });

  test('just short of it is not reached, however it is rounded', async () => {
    await open(session('2026-12-22', 3, { distance: 3 * MILE - 2 }));
    await openPage('Run');
    await setGoal('Week', { Miles: '3' });
    isButton('Weekly, 3 of 3 miles, almost there');
  });

  test('the bar grows, unless the phone asks for reduced motion', async () => {
    const bar = () => JSON.stringify(screen.getByTestId('progress').props.jestAnimatedStyle.value);
    const { phone, app } = await open(THIS_WEEK, { reducedMotion: false });
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    await wait(2000);
    await app.close();

    const again = await openApp(phone);
    await openTab('Reports');
    const first = bar();
    await wait(1000);
    expect(bar()).not.toBe(first);
    await again.close();

    await act(async () => phone.changeAppearance({ reducedMotion: true }));
    await openApp(phone);
    await openTab('Reports');
    const still = bar();
    await wait(1000);
    expect(bar()).toBe(still);
  });
});

describe('Reports', () => {
  test('shows the Goals for the week, month or year being looked at, by name, and opens the Exercise', async () => {
    const { phone } = await open(THIS_WEEK);
    await openPage('Run');
    await setGoal('Week', { Miles: '5' });
    await leavePage();
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '50' });
    await setGoal('Month', { 'Number of reps': '200' });
    await setGoal('Year', { 'Number of reps': '1000' });
    await leavePage();
    await openTab('Reports');
    const goals = () => screen.queryAllByRole('button', { name: / of / }).map((goal) => goal.props.accessibilityLabel);
    expect(goals()).toEqual(['Push-ups, 52 of 50 reps, reached, with 2 reps more', 'Run, 0 of 5 miles, 5 miles to go']);
    await choose('radio', 'Month');
    expect(goals()).toEqual(['Push-ups, 57 of 200 reps, 143 reps to go']);
    await choose('radio', 'Year');
    expect(goals()).toEqual(['Push-ups, 57 of 1,000 reps, 943 reps to go']);
    await choose('radio', 'Day');
    expect(goals()).toEqual([]);

    await choose('radio', 'Week');
    await tap('Previous week'); // Before the Goals were set
    expect(goals()).toEqual([]);
    await moveTo(phone, '2026-12-28T09:00');
    await tap('Next week');
    expect(goals()).toEqual(['Push-ups, 52 of 50 reps, met', 'Run, 0 of 5 miles, not met']);

    await tap('Run, 0 of 5 miles, not met');
    expect(screen.getByRole('header', { name: 'Run' })).toBeVisible();
    isButton('Weekly, 0 of 5 miles, 5 miles to go');
  });

  test('says where to set a Goal while there is none', async () => {
    await open(THIS_WEEK);
    await openTab('Reports');
    shows(/^No goals yet/);
    await choose('radio', 'Day');
    showsNot(/^No goals yet/);
  });
});

describe('The Goals tab', () => {
  const goals = () => screen.queryAllByRole('button', { name: / of / }).map((goal) => goal.props.accessibilityLabel);

  test('lists every Goal by when it starts again, where each is added, changed and deleted', async () => {
    await open(THIS_WEEK);
    await openTab('Goals');
    shows('No goals yet');
    await addGoal('Run', 'Week', { Miles: '5' });
    await addGoal('Push-ups', 'Month', { 'Number of reps': '200' });
    await addGoal('Push-ups', 'Week', { 'Number of reps': '50' });
    expect(goals()).toEqual([
      'Push-ups, 52 of 50 reps, reached, with 2 reps more', 'Run, 0 of 5 miles, 5 miles to go',
      'Push-ups, 57 of 200 reps, 143 reps to go',
    ]);
    shows('1 of 3 reached');
    shows('This week');
    shows('4 days left'); // Thursday to Sunday
    shows('This month');
    expect(screen.queryByText('This year')).toBeNull();

    await tap('Run, 0 of 5 miles, 5 miles to go');
    await type('Miles', '6');
    await tap('Save');
    await tap('Run, 0 of 6 miles, 6 miles to go');
    await tap('Delete goal');
    expect(goals()).toEqual([
      'Push-ups, 52 of 50 reps, reached, with 2 reps more', 'Push-ups, 57 of 200 reps, 143 reps to go',
    ]);
  });
});

describe('Goals in the calendar', () => {
  const summary = () => screen.queryByRole('header', { name: 'Goals' });

  test('the day one was reached is marked, and says which, and the month sums them up', async () => {
    const { phone } = await open({ ...THIS_WEEK, ...session('2026-12-23', 1, { reps: 10 }) });
    await openTab('Calendar');
    saysNot(/goal reached/);
    expect(summary()).toBeNull();
    await openTab('Goals');
    await addGoal('Push-ups', 'Week', { 'Number of reps': '60' });
    await addGoal('Push-ups', 'Month', { 'Number of reps': '200' });
    await openTab('Calendar');
    isButton('Monday 21 December, completed'); // 52 of 60
    isButton('Push-ups, 62 of 60 reps this week, reached');
    isButton('Push-ups, 67 of 200 reps this month');
    await tap('Wednesday 23 December, completed, goal reached');
    shows('Goal reached: Push-ups, 60 reps in a week');
    await tap('Back');
    await tap('Next month');
    expect(summary()).toBeNull();

    await moveTo(phone, '2027-01-14T09:00');
    await tap('Previous month');
    isButton('Push-ups, Met in 1 of 1 week, reached');
    isButton('Push-ups, 67 of 200 reps in the month');
    await tap('Push-ups, 67 of 200 reps in the month');
    expect(screen.getByRole('tab', { name: 'Goals' })).toBeSelected();
  });

  test('correcting what was done moves the mark', async () => {
    await open(THIS_WEEK);
    await openTab('Goals');
    await addGoal('Push-ups', 'Week', { 'Number of reps': '50' });
    await openTab('Calendar');
    await tap('Monday 21 December, completed, goal reached');
    await tap('Push-ups, 30, 22 reps');
    await type('Set 2, number of reps', '10');
    await tap('Save');
    showsNot(/^Goal reached: /);
    await tap('Back');
    isButton('Monday 21 December, completed');
  });
});

describe('Past periods', () => {
  /** A weekly Goal of 50 set on Thursday the 24th, looked at some weeks later. */
  async function weeksLater() {
    const { phone } = await open({
      ...THIS_WEEK,
      ...session('2026-12-30', 1, { reps: 20 }),
      ...session('2027-01-08', 1, { reps: 50 }),
    });
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '50' });
    expect(past()).toEqual([]);
    await moveTo(phone, '2027-01-12T09:00');
    return phone;
  }
  const THREE_WEEKS = [
    '4 to 10 January, 50 of 50 reps, met',
    '28 December 2026 to 3 January 2027, 20 of 50 reps, not met',
    '21 to 27 December 2026, 52 of 50 reps, met',
  ];

  test('start again at nothing, and stay visible as met or not met', async () => {
    await weeksLater();
    isButton('Weekly, 0 of 50 reps, 50 reps to go');
    expect(past()).toEqual(THREE_WEEKS);
  });

  test('restart the second the week is over', async () => {
    const { phone } = await open(THIS_WEEK);
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    await moveTo(phone, '2026-12-27T23:59:59');
    isButton('Weekly, 52 of 100 reps, 48 reps to go');
    expect(past()).toEqual([]);
    await moveTo(phone, '2026-12-28T00:00:00');
    isButton('Weekly, 0 of 100 reps, 100 reps to go');
    expect(past()).toEqual(['21 to 27 December, 52 of 100 reps, not met']);
  });

  test('changing the Goal changes this week and leaves them alone', async () => {
    await weeksLater();
    await tap('Weekly, 0 of 50 reps, 50 reps to go');
    await type('Number of reps', '10');
    await tap('Save');
    isButton('Weekly, 0 of 10 reps, 10 reps to go');
    expect(past()).toEqual(THREE_WEEKS);
  });

  test('deleting the Goal ends this week and leaves them alone, also after setting it again', async () => {
    const phone = await weeksLater();
    await tap('Weekly, 0 of 50 reps, 50 reps to go');
    await tap('Delete goal');
    saysNot(/to go$/);
    expect(past()).toEqual(THREE_WEEKS);

    await moveTo(phone, '2027-01-20T09:00');
    await setGoal('Week', { 'Number of reps': '30' });
    await moveTo(phone, '2027-01-25T09:00');
    // Nothing for the week of the 11th, in which it was deleted
    expect(past()).toEqual(['18 to 24 January, 0 of 30 reps, not met', ...THREE_WEEKS]);
  });

  test('one that was set and deleted on the same day leaves nothing behind', async () => {
    const { phone } = await open();
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '50' });
    await tap('Weekly, 0 of 50 reps, 50 reps to go');
    await tap('Delete goal');
    await moveTo(phone, '2027-01-12T09:00');
    expect(past()).toEqual([]);
  });

  test('correcting an old Result updates them, by the amount the Goal had then', async () => {
    await weeksLater();
    await tap('Weekly, 0 of 50 reps, 50 reps to go');
    await type('Number of reps', '500');
    await tap('Save');
    await leavePage();
    await openTab('Calendar');
    await tap('Previous month');
    await tap('Wednesday 30 December, completed');
    await correctTo('50', 'Push-ups, 20 reps');
    showsNot('Goal reached'); // Long ago, so it isn't celebrated, only put right
    shows('Goal reached: Push-ups, 50 reps in a week');
    await tap('Back');
    await openPage('Push-ups');
    expect(past()[1]).toBe('28 December 2026 to 3 January 2027, 50 of 50 reps, met');
  });

  test('months and years restart by the calendar', async () => {
    const { phone } = await open({ ...THIS_WEEK, ...session('2026-02-01', 1, { reps: 100 }) });
    await openPage('Push-ups');
    await setGoal('Month', { 'Number of reps': '60' });
    await setGoal('Year', { 'Number of reps': '150' });
    await moveTo(phone, '2027-03-01T09:00');
    expect(past()).toEqual([
      'February 2027, 0 of 60 reps, not met',
      'January 2027, 0 of 60 reps, not met',
      'December 2026, 57 of 60 reps, not met',
      '2026, 157 of 150 reps, met',
    ]);
  });

  test('only the latest are shown until asked for more', async () => {
    const { phone } = await open(THIS_WEEK);
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '50' });
    await moveTo(phone, '2027-02-24T09:00'); // Nine weeks later
    expect(past()).toHaveLength(4);
    await tap('Show earlier weeks');
    expect(past()).toHaveLength(9);
    expect(past()[8]).toBe('21 to 27 December 2026, 52 of 50 reps, met');
    expect(screen.queryByRole('button', { name: 'Show earlier weeks' })).toBeNull();
  });

  test('of a deleted Exercise stay visible, and its Goals end', async () => {
    await weeksLater();
    await tap('Back');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Reports');
    saysNot(/to go$/);
    await tap('Previous week');
    await tap('Push-ups, 50 of 50 reps, met');
    expect(past()).toEqual(THREE_WEEKS);
    expect(screen.queryByRole('button', { name: 'Set a goal' })).toBeNull();
  });

  test('another first day of the week regroups them, each once and by the amount it had', async () => {
    const phone = await weeksLater();
    await tap('Weekly, 0 of 50 reps, 50 reps to go');
    await type('Number of reps', '10');
    await tap('Save');
    await leavePage();
    await openTab('Settings');
    await choose('radio', 'Sunday');
    await openPage('Push-ups');
    isButton('Weekly, 0 of 10 reps, 10 reps to go');
    expect(past()).toEqual([
      '3 to 9 January, 50 of 50 reps, met',
      '27 December 2026 to 2 January 2027, 20 of 50 reps, not met',
      '20 to 26 December 2026, 57 of 50 reps, met',
    ]);
    await moveTo(phone, '2027-01-17T09:00');
    expect(past()[0]).toBe('10 to 16 January, 0 of 10 reps, not met');
    expect(past()).toHaveLength(4);
  });
});

async function correctTo(reps: string, row: string) {
  await tap(row);
  await type('Number of reps', reps);
  await tap('Save');
}

describe('Reaching a Goal', () => {
  /** Ten push-ups planned today, with a weekly Goal that needs them. */
  async function almost(options: Parameters<typeof fakePhone>[0] = {}, items: object[] = [PUSH_UPS]) {
    const stored = storedWith(session('2026-12-22', 1, { reps: 90 }), { '2026-12-24': { time: null, items } });
    const { phone, app } = await open({}, { stored, ...options });
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    return { phone, app };
  }
  async function doWorkout(phone: FakePhone) {
    await openTab('Today');
    await tap('Start workout');
    await passTime(phone, 4);
    await tap('Complete exercise');
    await passTime(phone, 1);
  }

  test('is celebrated when the Workout is over, once', async () => {
    const { phone, app } = await almost();
    await leavePage();
    await doWorkout(phone);
    says('Goal reached. Push-ups, 100 reps this week');
    await tap('Done');
    saysNot(/^Goal reached/);
    await openTab('Reports');
    isButton('Push-ups, 100 of 100 reps, reached');
    await app.close();
    await openApp(phone);
    saysNot(/^Goal reached/);
  });

  test('several at once are one celebration', async () => {
    const { phone } = await almost();
    await setGoal('Month', { 'Number of reps': '95' });
    await setGoal('Year', { 'Number of reps': '50' }); // Already reached, so nothing new
    await leavePage();
    await doWorkout(phone);
    says('2 goals reached. Push-ups, 100 reps this week. Push-ups, 95 reps this month');
    expect(screen.getAllByTestId('goal reached', { includeHiddenElements: true })).toHaveLength(1);
  });

  test('is not celebrated just by setting one that is already reached, nor by the next Workout', async () => {
    const { phone } = await almost();
    await tap('Weekly, 90 of 100 reps, 10 reps to go');
    await type('Number of reps', '80');
    await tap('Save');
    saysNot(/^Goal reached/);
    await leavePage();
    await doWorkout(phone);
    saysNot(/^Goal reached/);
  });

  test('a correction can reach it, but going back and forth is not celebrated again', async () => {
    const { phone, app } = await almost();
    await leavePage();
    await openTab('Calendar');
    await tap('Tuesday 22 December, completed');
    await correctTo('100', 'Push-ups, 90 reps');
    says('Goal reached. Push-ups, 100 reps this week');
    await correctTo('9', 'Push-ups, 100 reps');
    saysNot(/^Goal reached/);
    await correctTo('100', 'Push-ups, 9 reps');
    saysNot(/^Goal reached/);
    await correctTo('9', 'Push-ups, 100 reps');
    await app.close();

    await openApp(phone);
    await openTab('Calendar');
    await tap('Tuesday 22 December, completed');
    await correctTo('100', 'Push-ups, 9 reps');
    saysNot(/^Goal reached/);
  });

  test('a Workout logged by hand can reach it', async () => {
    await almost();
    await leavePage();
    await openTab('Calendar');
    await tap('Wednesday 23 December, nothing planned');
    await tap('Log by hand');
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '15');
    await tap('Save');
    await type('Duration, minutes', '10');
    await tap('Save');
    says('Goal reached. Push-ups, 100 reps this week');
  });

  test('a higher Goal can be celebrated again', async () => {
    const { phone } = await almost();
    await leavePage();
    await doWorkout(phone);
    await tap('Push-ups, 10 reps');
    await type('Number of reps', '30');
    await tap('Save');
    await tap('Done');
    await openPage('Push-ups');
    await tap('Weekly, 120 of 100 reps, reached, with 20 reps more');
    await type('Number of reps', '150');
    await tap('Save');
    await leavePage();
    await openTab('Calendar');
    await tap('Tuesday 22 December, completed');
    await correctTo('120', 'Push-ups, 90 reps');
    says('Goal reached. Push-ups, 150 reps this week');
  });

  test('counts for the week the Workout started in, also past midnight', async () => {
    const stored = storedWith(session('2026-12-22', 1, { reps: 90 }), { '2026-12-27': { time: null, items: [PUSH_UPS] } });
    const { phone } = await open({}, { stored, now: '2026-12-27T23:58' });
    await openPage('Push-ups');
    await setGoal('Week', { 'Number of reps': '100' });
    await leavePage();
    await openTab('Today');
    await tap('Start workout');
    await passTime(phone, 300);
    await tap('Complete exercise');
    says('Goal reached. Push-ups, 100 reps last week');
  });

  test('waits on Today if the Workout ended while another screen was open', async () => {
    const { phone } = await almost({}, [exercise(2, 1, { type: 'reps', amount: 10 }), PLANK]);
    await leavePage();
    await openTab('Today');
    await tap('Start workout');
    await passTime(phone, 4);
    await tap('Complete exercise');
    await pressBack();
    await openTab('Settings');
    await passTime(phone, 61);
    await openTab('Today');
    says('Goal reached. Push-ups, 100 reps this week');
    await openTab('Reports');
    await openTab('Today');
    saysNot(/^Goal reached/);
  });

  test('moves a little, and with reduced motion not at all', async () => {
    const badge = () =>
      JSON.stringify(screen.getByTestId('goal reached', { includeHiddenElements: true }).props.jestAnimatedStyle.value);
    const moving = await almost({ reducedMotion: false });
    await leavePage();
    await doWorkout(moving.phone);
    const first = badge();
    await wait(1500);
    const last = badge();
    expect(last).not.toBe(first);
    await wait(1000);
    expect(badge()).toBe(last);
    await moving.app.close();

    const still = await almost();
    await leavePage();
    await doWorkout(still.phone);
    expect(badge()).toBe(last);
  });

  test('a Workout that reaches none says nothing about Goals', async () => {
    const { phone } = await start([PUSH_UPS]);
    await passTime(phone, 4);
    await tap('Complete exercise');
    saysNot(/goals? reached/i);
  });
});

test('an update from the version before Goals keeps everything and can set them', async () => {
  const past = session('2026-12-20', 1, { reps: 12 })['2026-12-20'];
  const before = {
    ...JSON.parse(planned({ ...RUN, gps: true })),
    version: 11,
    repeatingItems: [],
    usualTimes: [],
    settings: {
      units: { distance: 'kilometres', weight: 'pounds' },
      weekStart: 0,
      defaultRest: 90,
      automaticRests: false,
      streakRules: [{ from: null, rule: 'every-day' }],
    },
    sessions: { '2026-12-20': { ...past, handLogged: false, items: past.items.map((item) => ({ ...item, gps: false })) } },
    sessionInProgress: null,
  };
  const { phone } = await open({}, { stored: JSON.stringify(before) });
  await openPage('Push-ups');
  await setGoal('Week', { 'Number of reps': '20' });
  isButton('Weekly, 12 of 20 reps, 8 reps to go');
  const { workouts, repeatingItems, usualTimes, ...others } = before as any;
  expect(saved(phone)).toEqual({
    ...others,
    version: 14,
    plans: [{ workouts, repeatingItems, usualTimes }],
    sessions: { '2026-12-20': [{ ...before.sessions['2026-12-20'], slot: 0 }] },
    settings: { ...before.settings, reminders: { workout: true, evening: true, eveningTime: '19:00' } },
    goals: [{ exerciseId: 1, every: 'week', type: 'reps', from: '2026-12-24', amount: 20, celebratedOn: null }],
  });
});
