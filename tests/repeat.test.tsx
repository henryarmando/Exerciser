import { act, screen, within } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, doAction, drag, openApp, openTab, pressBack, tap, type, wait } from './openApp';
import { add, topOf, workout } from './planning';
import { exercise, isDoing, passTime, rest, saved, shows } from './sessions';

/** Opens the app on Thursday 24 December 2026, at nine, unless told otherwise. */
async function open(options: Parameters<typeof fakePhone>[0] = {}) {
  const phone = fakePhone({ now: '2026-12-24T09:00', ...options });
  const app = await openApp(phone);
  return { phone, app };
}

/** Adds an Exercise that Repeats to the day on show. */
async function addRepeating(name: string, amounts: Record<string, string>, repeat: string, last?: string) {
  await tap('Add exercise');
  await tap(name);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  await choose('radio', repeat);
  if (last) {
    await choose('radio', 'On a day');
    while (!screen.queryByRole('button', { name: last })) await tap('Later month');
    await tap(last);
  }
  await tap('Save');
}

const pushUps = (repeat = 'Daily') => addRepeating('Push-ups', { 'Number of reps': '10' }, repeat);
const squats = (repeat = 'Daily') => addRepeating('Squats', { 'Number of reps': '15' }, repeat);
const sitUps = (repeat = 'Daily') => addRepeating('Sit-ups', { 'Number of reps': '20' }, repeat);

const PUSH_UPS = 'Push-ups, 10 reps, 1 set, repeats daily';
const SQUATS = 'Squats, 15 reps, 1 set, repeats daily';
const SIT_UPS = 'Sit-ups, 20 reps, 1 set, repeats daily';
const REST = (after: string, seconds = 60) => `Rest for ${seconds} seconds, after ${after}`;

const goTo = (phone: FakePhone, day: string) => act(async () => phone.moveClockTo(`${day}T09:00`));

/** What Today says once it is that day. */
async function workoutOnceItIs(phone: FakePhone, day: string) {
  await goTo(phone, day);
  return screen.queryByLabelText('Workout') ? workout() : [];
}

/** Opens a day of the month on show in the calendar. */
async function openDay(name: string) {
  await openTab('Calendar');
  await user(name);
}
const user = async (name: string) =>
  tap(screen.getByRole('button', { name: new RegExp(`^${name}, `) }).props.accessibilityLabel);

/** What the plan of a day gone by says, which can only be read. */
async function pastDay(name: string) {
  await openDay(name);
  const rows = within(screen.getByLabelText('Workout'))
    .getAllByLabelText(/, /)
    .map((row) => row.props.accessibilityLabel);
  await tap('Back');
  await openTab('Today');
  return rows;
}

const plannedDates = () =>
  screen
    .getAllByRole('button', { name: /^\w+day \d+ .*, planned$/ })
    .map((day) => Number(day.props.accessibilityLabel.split(' ')[1]));

async function change(item: string, amounts: Record<string, string>, days?: string) {
  await tap(item);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  if (days) await choose('radio', days);
  await tap('Save');
}

const THIS = 'Just this day';
const FUTURE = 'This and future days';

describe('Which days it falls on', () => {
  const odd = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31];

  test.each([
    // The day it starts, the Repeat, and the days planned in that month and the ones after
    ['2026-12-28', 'Daily', [[28, 29, 30, 31]]],
    // 2028 is a leap year: 29 February is followed by 2 March
    ['2028-02-25', 'Every other day', [[25, 27, 29], [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]]],
    // In New York, clocks go forward on 14 March 2027 and back on 7 November 2027
    ['2027-03-11', 'Every other day', [[11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]]],
    ['2027-11-05', 'Every other day', [[5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29], odd]],
    ['2027-03-11', 'Weekly', [[11, 18, 25], [1, 8, 15, 22, 29]]],
    ['2027-10-31', 'Weekly', [[31], [7, 14, 21, 28]]],
    ['2027-12-31', 'Monthly', [[31], [31], [29], [31], [30], [31], [30]]],
    ['2027-01-31', 'Monthly', [[31], [28], [31]]],
    ['2027-01-30', 'Monthly', [[30], [28], [30], [30]]],
    ['2027-01-29', 'Monthly', [[29], [28], [29]]],
    ['2027-02-28', 'Monthly', [[28], [28]]],
  ])('from %s, %s', async (start, repeat, months) => {
    await open({ now: `${start}T09:00` });
    await pushUps(repeat);
    await openTab('Calendar');
    const seen = [];
    for (const month of months) {
      if (seen.length > 0) await tap('Next month');
      // Today's label also says that it is today
      const dates = screen.getAllByRole('button', { name: /, planned$/ });
      seen.push(dates.map((day) => Number(day.props.accessibilityLabel.split(' ')[1])));
      expect(seen.at(-1)).toHaveLength(month.length);
    }
    expect(seen).toEqual(months);
  });

  test('up to and including its last day', async () => {
    const { phone } = await open();
    await addRepeating('Push-ups', { 'Number of reps': '10' }, 'Daily', 'Saturday 2 January');
    expect(await workoutOnceItIs(phone, '2027-01-02')).toEqual([PUSH_UPS]);
    await tap(PUSH_UPS);
    shows('Daily. Last day: Saturday 2 January 2027');
    await tap('Cancel');
    expect(await workoutOnceItIs(phone, '2027-01-03')).toEqual([]);
    shows('Nothing planned today');
  });

  test('saving without the last day that was asked for says so, and earlier days are not offered', async () => {
    await open();
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '10');
    await choose('radio', 'Weekly');
    shows('Weekly, on Thursdays');
    await choose('radio', 'On a day');
    expect(screen.getByRole('button', { name: 'Wednesday 23 December' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Earlier month' })).toBeDisabled();
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add the last day.');
    await choose('radio', 'Never');
    await tap('Save');
    expect(workout()).toEqual(['Push-ups, 10 reps, 1 set, repeats weekly']);
  });

  test('a monthly one says what happens in shorter months, and how often it Repeats can be seen', async () => {
    await open({ now: '2027-01-31T09:00' });
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '10');
    await choose('radio', 'Monthly');
    shows('Monthly, on the 31st, or the last day of shorter months');
    await tap('Save');
    shows('Monthly');
  });
});

describe('Items from different Repeats', () => {
  test('meet in one Workout, with a Rest between any two and none at the ends', async () => {
    const { phone } = await open();
    await pushUps('Daily');
    await squats('Weekly');
    await sitUps('Every other day');
    const [weekly, otherDay] = ['Squats, 15 reps, 1 set, repeats weekly', 'Sit-ups, 20 reps, 1 set, repeats every other day'];
    expect(workout()).toEqual([PUSH_UPS, REST('Push-ups'), weekly, REST('Squats'), otherDay]);

    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS]);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual([PUSH_UPS, REST('Push-ups'), otherDay]);
    expect(await workoutOnceItIs(phone, '2026-12-31')).toEqual([PUSH_UPS, REST('Push-ups'), weekly]);
    expect(await workoutOnceItIs(phone, '2027-01-07')).toEqual([
      PUSH_UPS, REST('Push-ups'), weekly, REST('Squats'), otherDay,
    ]);
    await tap('Start workout');
    await passTime(phone, 3);
    isDoing('Push-ups');
  });

  test('join what is already planned for later days, before or after it Repeats', async () => {
    const { phone } = await open();
    await openDay('Saturday 26 December');
    await add('Plank', { Minutes: '1' });
    await tap('Back');
    await openTab('Today');
    await pushUps();
    const joined = ['Plank, 1 minute, 1 set', REST('Plank'), PUSH_UPS];
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual(joined);

    await goTo(phone, '2026-12-28');
    await add('Plank', { Minutes: '2' });
    expect(workout()).toEqual([PUSH_UPS, REST('Push-ups'), 'Plank, 2 minutes, 1 set']);
    expect(await workoutOnceItIs(phone, '2026-12-29')).toEqual([PUSH_UPS]);
    expect(await pastDay('Saturday 26 December')).toEqual([
      'Plank, 1 minute, 1 set', REST('Plank'), 'Push-ups, 10 reps, 1 set',
    ]);
  });

  test('have no Rests between them when automatic Rests are off', async () => {
    const { phone } = await open();
    await openTab('Settings');
    await choose('switch', 'Add rests automatically');
    await openTab('Today');
    await pushUps();
    await squats();
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS, 'Add rest after Push-ups', SQUATS]);
  });

  test('keep the Rests they were planned with when the default length changes', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await goTo(phone, '2026-12-26');
    await openTab('Settings');
    await tap('Rest length, 60 seconds');
    await type('Rest in seconds', '90');
    await tap('Save');
    await openTab('Today');
    expect(workout()).toEqual([PUSH_UPS, REST('Push-ups'), SQUATS]);
    expect(await pastDay('Friday 25 December')).toEqual([
      'Push-ups, 10 reps, 1 set', REST('Push-ups'), 'Squats, 15 reps, 1 set',
    ]);
  });
});

describe('Changing the Target', () => {
  test('is for just this day unless told otherwise, on Today and in the calendar', async () => {
    const { phone } = await open();
    await pushUps();
    await tap(PUSH_UPS);
    expect(screen.getByRole('radio', { name: THIS })).toBeChecked();
    await type('Number of reps', '5');
    await tap('Save');
    expect(workout()).toEqual(['Push-ups, 5 reps, 1 set, repeats daily']);

    await openDay('Saturday 26 December');
    await tap(PUSH_UPS);
    expect(screen.getByRole('radio', { name: THIS })).toBeChecked();
    await type('Number of reps', '7');
    await tap('Save');
    await tap('Back');
    await openTab('Today');
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS]);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual(['Push-ups, 7 reps, 1 set, repeats daily']);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual([PUSH_UPS]);
  });

  test('on this and future days leaves days gone by as they were', async () => {
    const { phone, app } = await open();
    await pushUps();
    await goTo(phone, '2026-12-26');
    await change(PUSH_UPS, { 'Number of reps': '12' }, FUTURE);
    const twelve = 'Push-ups, 12 reps, 1 set, repeats daily';
    expect(workout()).toEqual([twelve]);
    expect(await pastDay('Friday 25 December')).toEqual(['Push-ups, 10 reps, 1 set']);
    await app.close();
    await openApp(phone);
    expect(await pastDay('Thursday 24 December')).toEqual(['Push-ups, 10 reps, 1 set']);
    expect(await workoutOnceItIs(phone, '2027-06-01')).toEqual([twelve]);
  });

  test('a later day changed by hand keeps its own Target, and otherwise follows', async () => {
    const { phone } = await open();
    await pushUps();
    await openDay('Saturday 26 December');
    await change(PUSH_UPS, { 'Number of reps': '5' });
    await tap('Back');
    await openDay('Sunday 27 December');
    await add('Plank', { Minutes: '1' });
    await tap('Back');
    await openTab('Today');

    await change(PUSH_UPS, { 'Number of reps': '12' }, FUTURE);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual(['Push-ups, 5 reps, 1 set, repeats daily']);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual([
      'Push-ups, 12 reps, 1 set, repeats daily', REST('Push-ups'), 'Plank, 1 minute, 1 set',
    ]);
  });

  test('a change planned to start later stays, but goes when the item is removed before it', async () => {
    const { phone, app } = await open();
    await pushUps();
    await openDay('Monday 28 December');
    await change(PUSH_UPS, { 'Number of reps': '20' }, FUTURE);
    await tap('Back');
    await openTab('Today');
    await change(PUSH_UPS, { 'Number of reps': '12' }, FUTURE);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual(['Push-ups, 12 reps, 1 set, repeats daily']);
    const stored = phone.storage.read()!;
    expect(await workoutOnceItIs(phone, '2026-12-28')).toEqual(['Push-ups, 20 reps, 1 set, repeats daily']);
    await app.close();

    const again = fakePhone({ now: '2026-12-27T09:00', stored });
    await openApp(again);
    await tap('Push-ups, 12 reps, 1 set, repeats daily');
    await choose('radio', FUTURE);
    await tap('Remove from this and future days');
    expect(await workoutOnceItIs(again, '2026-12-28')).toEqual([]);
    expect(await pastDay('Saturday 26 December')).toEqual(['Push-ups, 12 reps, 1 set']);
  });

  test('a Session in progress keeps its own copy', async () => {
    const { phone } = await open();
    await pushUps();
    await tap('Start workout');
    await passTime(phone, 4);
    await pressBack();
    await tap(PUSH_UPS);
    await choose('radio', FUTURE);
    await tap('Remove from this and future days');
    await tap('Return to workout');
    isDoing('Push-ups');
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');
    expect(await pastDayAfter(phone)).toBeVisible();
  });
  async function pastDayAfter(phone: FakePhone) {
    await goTo(phone, '2026-12-25');
    await openDay('Thursday 24 December');
    return screen.getByRole('button', { name: 'Push-ups, 10 reps' });
  }
});

test('whether GPS measures it Repeats too, and can be switched for one day', async () => {
  const { phone } = await open();
  await addRepeating('Run', { Miles: '1' }, 'Daily');
  const run = 'Run, 1 mile, 1 set, repeats daily';
  const gps = () => screen.getByRole('switch', { name: 'Measure distance with GPS' });
  await tap(run);
  expect(gps()).toBeChecked();
  await choose('switch', 'Measure distance with GPS');
  await tap('Save');
  await tap(run);
  expect(gps()).not.toBeChecked();
  await tap('Cancel');
  await goTo(phone, '2026-12-25');
  await tap(run);
  expect(gps()).toBeChecked();
});

describe('Removing', () => {
  test('from just this day leaves the others', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await tap(PUSH_UPS);
    await tap('Remove from just this day');
    expect(workout()).toEqual([SQUATS]);
    await tap(SQUATS);
    await tap('Remove from just this day');
    shows('Nothing planned today');
    await openTab('Calendar');
    expect(screen.getByRole('button', { name: 'Thursday 24 December, today, nothing planned' })).toBeVisible();
    await openTab('Today');
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS, REST('Push-ups'), SQUATS]);
  });

  test('a day it was taken out of stays without it when the rest changes', async () => {
    const { phone } = await open();
    await pushUps();
    await openDay('Saturday 26 December');
    await tap(PUSH_UPS);
    await tap('Remove from just this day');
    await tap('Back');
    await openTab('Today');
    await change(PUSH_UPS, { 'Number of reps': '12' }, FUTURE);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual([]);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual(['Push-ups, 12 reps, 1 set, repeats daily']);
  });

  test('from this and future days keeps the days before, also Missed ones, and days changed by hand let go too', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await openDay('Tuesday 29 December');
    await change(PUSH_UPS, { 'Number of reps': '5' });
    await tap('Back');
    await openTab('Today');
    await goTo(phone, '2026-12-26');
    await tap(PUSH_UPS);
    await choose('radio', FUTURE);
    await tap('Remove from this and future days');
    expect(workout()).toEqual([SQUATS]);
    expect(await pastDay('Friday 25 December')).toEqual([
      'Push-ups, 10 reps, 1 set', REST('Push-ups'), 'Squats, 15 reps, 1 set',
    ]);
    await openTab('Calendar');
    expect(screen.getByRole('button', { name: 'Friday 25 December, missed' })).toBeVisible();
    await openTab('Today');
    expect(await workoutOnceItIs(phone, '2026-12-29')).toEqual([SQUATS]);
  });
});

describe('Moving', () => {
  test('asks afterwards, with just this day as what happens if nothing is answered', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    const [from, to] = [PUSH_UPS, SQUATS].map((name) => topOf(screen.getByRole('button', { name }))!);
    await drag(PUSH_UPS, to - from);
    shows('Which days is this change for?');
    expect(screen.getByRole('button', { name: 'Start workout' })).toBeVisible();
    expect(workout()).toEqual([SQUATS, REST('Squats'), PUSH_UPS]);
    await tap(THIS);
    expect(screen.queryByText('Which days is this change for?')).toBeNull();
    expect(workout()).toEqual([SQUATS, REST('Squats'), PUSH_UPS]);
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS, REST('Push-ups'), SQUATS]);
  });

  test('on future days too, along with the Rests as they are now', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await sitUps();
    await change(REST('Squats'), { 'Rest in seconds': '90' }, FUTURE);
    await goTo(phone, '2026-12-25');
    await doAction(SIT_UPS, 'moveUp');
    await doAction(SIT_UPS, 'moveUp');
    await wait(16);
    const moved = [SIT_UPS, REST('Sit-ups'), PUSH_UPS, REST('Push-ups', 90), SQUATS];
    expect(workout()).toEqual(moved);
    await tap('Future days too');
    expect(workout()).toEqual(moved);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual(moved);
    expect(await pastDay('Thursday 24 December')).toEqual([
      'Push-ups, 10 reps, 1 set', REST('Push-ups'), 'Squats, 15 reps, 1 set', REST('Squats', 90), 'Sit-ups, 20 reps, 1 set',
    ]);
  });

  test('is not asked about when moved back, or when only this day has the item', async () => {
    await open();
    await pushUps();
    await squats();
    await add('Plank', { Minutes: '1' });
    await doAction('Plank, 1 minute, 1 set', 'moveUp');
    expect(screen.queryByText('Which days is this change for?')).toBeNull();
    await doAction(PUSH_UPS, 'moveDown');
    await doAction(PUSH_UPS, 'moveDown');
    shows('Which days is this change for?');
    await doAction(PUSH_UPS, 'moveUp');
    await doAction(PUSH_UPS, 'moveUp');
    expect(screen.queryByText('Which days is this change for?')).toBeNull();
  });

  test('a later day in its own order keeps it, and one that only has more in it follows', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await sitUps();
    await openDay('Saturday 26 December');
    await doAction(SIT_UPS, 'moveUp');
    await tap('Back');
    await openDay('Sunday 27 December');
    await add('Plank', { Minutes: '1' });
    await tap('Back');
    await openTab('Today');
    await doAction(PUSH_UPS, 'moveDown');
    await tap('Future days too');
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([
      SQUATS, REST('Squats'), PUSH_UPS, REST('Push-ups'), SIT_UPS,
    ]);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual([
      PUSH_UPS, REST('Push-ups'), SIT_UPS, REST('Sit-ups'), SQUATS,
    ]);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual([
      SQUATS, REST('Squats'), PUSH_UPS, REST('Push-ups'), SIT_UPS, REST('Sit-ups'), 'Plank, 1 minute, 1 set',
    ]);
  });
});

describe('Rests between repeating items', () => {
  async function openWithTwo() {
    const opened = await open();
    await pushUps();
    await squats();
    return opened;
  }

  test('are changed for just this day, or for future days too', async () => {
    const { phone } = await openWithTwo();
    await change(REST('Push-ups'), { 'Rest in seconds': '30' });
    expect(workout()[1]).toBe(REST('Push-ups', 30));
    expect((await workoutOnceItIs(phone, '2026-12-25'))[1]).toBe(REST('Push-ups'));
    await change(REST('Push-ups'), { 'Rest in seconds': '90' }, FUTURE);
    expect(workout()[1]).toBe(REST('Push-ups', 90));
    expect((await workoutOnceItIs(phone, '2026-12-26'))[1]).toBe(REST('Push-ups', 90));
    expect((await pastDay('Thursday 24 December'))[1]).toBe(REST('Push-ups', 30));
  });

  test('are deleted on future days, and added there again', async () => {
    const { phone } = await openWithTwo();
    await tap(REST('Push-ups'));
    await choose('radio', FUTURE);
    await tap('Delete rest');
    expect(await workoutOnceItIs(phone, '2026-12-25')).toEqual([PUSH_UPS, 'Add rest after Push-ups', SQUATS]);
    await tap('Add rest after Push-ups');
    await tap('Future days too');
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual([PUSH_UPS, REST('Push-ups'), SQUATS]);
  });

  test("one beside an item of this day alone doesn't ask", async () => {
    await open();
    await pushUps();
    await add('Plank', { Minutes: '1' });
    await tap(REST('Push-ups'));
    expect(screen.queryByRole('radio', { name: FUTURE })).toBeNull();
  });
});

describe('Changing the Repeat', () => {
  test('an item of one day starts to Repeat from that day', async () => {
    const { phone } = await open();
    await add('Push-ups', { 'Number of reps': '10' });
    await tap('Push-ups, 10 reps, 1 set');
    expect(screen.queryByRole('radio', { name: THIS })).toBeNull();
    await choose('radio', 'Weekly');
    await tap('Save');
    expect(workout()).toEqual(['Push-ups, 10 reps, 1 set, repeats weekly']);
    expect(await workoutOnceItIs(phone, '2026-12-30')).toEqual([]);
    expect(await workoutOnceItIs(phone, '2026-12-31')).toEqual(['Push-ups, 10 reps, 1 set, repeats weekly']);
  });

  test('another Repeat counts from this day on, also for later days changed by hand', async () => {
    const { phone } = await open();
    await pushUps();
    await openDay('Sunday 27 December');
    await change(PUSH_UPS, { 'Number of reps': '5' });
    await tap('Back');
    await openTab('Today');
    await goTo(phone, '2026-12-26');
    await tap(PUSH_UPS);
    expect(screen.queryByRole('radio', { name: 'Weekly' })).toBeNull();
    shows(`To change or stop it, choose "This and future days".`);
    await choose('radio', FUTURE);
    await choose('radio', 'Every other day');
    await tap('Save');
    const otherDay = 'Push-ups, 10 reps, 1 set, repeats every other day';
    expect(workout()).toEqual([otherDay]);
    expect(await workoutOnceItIs(phone, '2026-12-27')).toEqual([]);
    expect(await workoutOnceItIs(phone, '2026-12-28')).toEqual([otherDay]);
    expect(await pastDay('Friday 25 December')).toEqual(['Push-ups, 10 reps, 1 set']);
  });

  test('stopping it leaves the item on this day only', async () => {
    const { phone } = await open();
    await pushUps();
    await goTo(phone, '2026-12-25');
    await tap(PUSH_UPS);
    await choose('radio', FUTURE);
    await choose('radio', "Doesn't repeat");
    await tap('Save');
    expect(workout()).toEqual(['Push-ups, 10 reps, 1 set']);
    expect(await workoutOnceItIs(phone, '2026-12-26')).toEqual([]);
    expect(await pastDay('Friday 25 December')).toEqual(['Push-ups, 10 reps, 1 set']);
    expect(await pastDay('Thursday 24 December')).toEqual(['Push-ups, 10 reps, 1 set']);
  });

  test('a last day can be set, moved and taken away later', async () => {
    const { phone } = await open();
    await pushUps();
    const setEnd = async (steps: () => Promise<void>) => {
      await tap(PUSH_UPS);
      await choose('radio', FUTURE);
      await steps();
      await tap('Save');
    };
    await setEnd(async () => {
      await choose('radio', 'On a day');
      await tap('Saturday 26 December');
    });
    await openTab('Calendar');
    expect(plannedDates()).toEqual([24, 25, 26]);
    await openDay('Friday 25 December');
    await setEnd(async () => tap('Tuesday 29 December'));
    await tap('Back');
    expect(plannedDates()).toEqual([24, 25, 26, 27, 28, 29]);
    await openTab('Today');
    await setEnd(async () => choose('radio', 'Never'));
    expect(await workoutOnceItIs(phone, '2027-02-01')).toEqual([PUSH_UPS]);
  });

  test('a monthly one changed in February goes back to the 31st', async () => {
    const { phone } = await open({ now: '2027-01-31T09:00' });
    await pushUps('Monthly');
    await goTo(phone, '2027-02-28');
    await change('Push-ups, 10 reps, 1 set, repeats monthly', { 'Number of reps': '12' }, FUTURE);
    const twelve = 'Push-ups, 12 reps, 1 set, repeats monthly';
    expect(workout()).toEqual([twelve]);
    expect(await workoutOnceItIs(phone, '2027-03-28')).toEqual([]);
    expect(await workoutOnceItIs(phone, '2027-03-31')).toEqual([twelve]);
  });
});

describe('The set time', () => {
  async function setTime(hour: string, days?: string) {
    await tap(screen.queryByRole('button', { name: 'Set a time' }) ? 'Set a time' : 'Change time');
    await choose('radio', 'At a set time');
    await type('Hour', hour);
    if (days) await choose('radio', days);
    await tap('Save');
  }

  test('is for just this day unless told otherwise', async () => {
    const { phone } = await open();
    await pushUps();
    await setTime('7');
    shows('7:00 am, about 1 minute');
    await goTo(phone, '2026-12-25');
    shows('Any time, about 1 minute');
  });

  test('can be for all future days, and another for one weekday', async () => {
    const { phone } = await open();
    await pushUps();
    await setTime('7', 'This and all future days');
    await goTo(phone, '2026-12-26');
    shows('7:00 am, about 1 minute');
    await setTime('9', 'This and future Saturdays');
    shows('9:00 am, about 1 minute');
    await goTo(phone, '2026-12-27');
    shows('7:00 am, about 1 minute');
    await goTo(phone, '2027-01-02');
    shows('9:00 am, about 1 minute');
    await openDay('Friday 1 January');
    shows('At 7:00 am');
    await tap('Back');
    await openTab('Today');
    await setTime('8', 'This and all future days');
    await goTo(phone, '2027-01-09');
    shows('8:00 am, about 1 minute');
  });

  test('a later day with a time of its own keeps it, and one without follows', async () => {
    const { phone } = await open();
    await pushUps();
    await openDay('Saturday 26 December');
    await setTime('11');
    await tap('Back');
    await openDay('Sunday 27 December');
    await change(PUSH_UPS, { 'Number of reps': '5' });
    await tap('Back');
    await openTab('Today');
    await setTime('7', 'This and all future days');
    await goTo(phone, '2026-12-26');
    shows('11:00 am, about 1 minute');
    await goTo(phone, '2026-12-27');
    shows('7:00 am, about 1 minute');
  });

  test('stays with what is left of today when the Repeat stops, and other days without Repeats are Any Time', async () => {
    const { phone } = await open();
    await pushUps();
    await setTime('7', 'This and all future days');
    await tap(PUSH_UPS);
    await choose('radio', FUTURE);
    await choose('radio', "Doesn't repeat");
    await tap('Save');
    shows('7:00 am, about 1 minute');
    await goTo(phone, '2026-12-25');
    await add('Push-ups', { 'Number of reps': '10' });
    shows('Any time, about 1 minute');
    await tap('Set a time');
    expect(screen.queryByRole('radio', { name: 'This and all future days' })).toBeNull();
  });
});

describe('Deleting an Exercise', () => {
  test('ends its Repeats from today on, and past days still show it', async () => {
    const { phone } = await open();
    await pushUps();
    await squats();
    await openDay('Tuesday 29 December');
    await change(SQUATS, { 'Number of reps': '5' });
    await tap('Back');
    await openTab('Today');
    await goTo(phone, '2026-12-26');
    await openTab('Exercises');
    await tap('Squats');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Today');
    expect(workout()).toEqual([PUSH_UPS]);
    expect(await pastDay('Friday 25 December')).toEqual([
      'Push-ups, 10 reps, 1 set', REST('Push-ups'), 'Squats, 15 reps, 1 set',
    ]);
    expect(await workoutOnceItIs(phone, '2026-12-29')).toEqual([PUSH_UPS]);
    await openTab('Calendar');
    expect(screen.getByRole('button', { name: 'Friday 25 December, missed' })).toBeVisible();
  });
});

describe('What is stored', () => {
  test('does not grow as days go by, nor by looking at them', async () => {
    const { phone } = await open();
    await pushUps();
    await squats('Weekly');
    await tap('Got it');
    const before = phone.storage.read();
    for (const day of ['2026-12-25', '2026-12-31', '2027-03-01']) await goTo(phone, day);
    await openDay('Thursday 4 March');
    expect(phone.storage.read()).toBe(before);
  });

  test('a form left open over midnight changes no day, and nor does a Save before the screen notices', async () => {
    const { phone } = await open({ now: '2026-12-24T23:59:59' });
    await pushUps();
    const before = saved(phone);
    await tap(PUSH_UPS);
    await type('Number of reps', '99');
    await choose('radio', FUTURE);
    phone.lock(); // The screen isn't told that time passes
    phone.moveClockTo('2026-12-25T00:00:00');
    await tap('Save');
    expect(saved(phone)).toEqual(before);
  });

  test('one-off plans from the version before Repeats are unchanged, and can be made to Repeat', async () => {
    const plank = exercise(7, 2, { type: 'time', amount: 60 });
    const reps = exercise(9, 1, { type: 'reps', amount: 10, sets: 3, weight: 5 }, 45);
    const workouts = {
      '2026-12-22': { time: '06:30', items: [{ ...plank, id: 5 }] },
      '2026-12-24': { time: '07:30', items: [reps, rest(8, 75), plank] },
      '2026-12-31': { time: null, items: [{ ...plank, id: 6 }] },
    };
    const phone = fakePhone({
      now: '2026-12-24T09:00',
      stored: JSON.stringify({
        version: 10,
        welcomeDismissed: true,
        exercises: [
          { id: 1, name: 'Push-ups', description: '', category: 'Chest', trackingTypes: ['reps'] },
          { id: 2, name: 'Plank', description: '', category: 'Abdomen', trackingTypes: ['time'] },
        ],
        nextExerciseId: 3,
        deletedExercises: [],
        workouts,
        nextItemId: 10,
        settings: {
          units: { distance: 'miles', weight: 'kilograms' },
          weekStart: 1,
          defaultRest: 60,
          automaticRests: true,
          streakRules: [{ from: null, rule: 'every-other-day' }],
        },
        sessions: {},
        sessionInProgress: null,
      }),
    });
    await openApp(phone);
    const today = ['Push-ups, 10 reps, 3 sets, 5 kilograms', 'Rest for 75 seconds, after Push-ups', 'Plank, 1 minute, 1 set'];
    expect(workout()).toEqual(today);
    expect(screen.getByText(/^7:30 am/)).toBeVisible();

    await tap('Plank, 1 minute, 1 set');
    await choose('radio', 'Weekly');
    await tap('Save');
    expect(saved(phone).plans[0].workouts['2026-12-22']).toMatchObject(workouts['2026-12-22']);
    expect(workout()).toEqual([...today.slice(0, 2), 'Plank, 1 minute, 1 set, repeats weekly']);
    expect(await workoutOnceItIs(phone, '2026-12-31')).toEqual([
      'Plank, 1 minute, 1 set', REST('Plank', 75), 'Plank, 1 minute, 1 set, repeats weekly',
    ]);
    expect(await workoutOnceItIs(phone, '2027-01-07')).toEqual(['Plank, 1 minute, 1 set, repeats weekly']);
  });
});
