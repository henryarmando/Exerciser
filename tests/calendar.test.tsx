import { act, screen, within } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, drag, openApp, openTab, pressBack, tap, type } from './openApp';
import { add, topOf, workout } from './planning';
import { exercise, passTime, rest, saved, shows } from './sessions';

const PUSH_UPS = exercise(1, 1, { type: 'reps', amount: 10 });
const PLANK = exercise(3, 2, { type: 'time', amount: 60, sets: 2 });

/** 10 reps of 3 seconds, a Rest of 60, and twice a minute with 60 between: 4 minutes 30 seconds */
const PLAN = { time: null, items: [PUSH_UPS, rest(2, 60), PLANK] };

const done = (item: object, name: string, category: string, sets: object[], skipped = false) => ({
  ...item,
  name,
  category,
  result: { sets, weight: null },
  skipped,
});
const pushUps = (...reps: number[]) => done(PUSH_UPS, 'Push-ups', 'Chest', reps.map((each) => ({ reps: each })));
const plank = (...times: number[]) => done(PLANK, 'Plank', 'Abdomen', times.map((time) => ({ time })));
const skipped = (item: object) => ({ ...item, skipped: true });

const session = (day: string, items: object[], endedEarly: object | null = null) => ({
  day,
  startedAt: 5_000_000,
  duration: 272.4,
  endedEarly,
  items,
});

interface Kept {
  workouts?: Record<string, object>;
  sessions?: object[];
  weekStart?: number;
  sessionInProgress?: object;
}

/** What the version that brought the calendar's Sessions stored. */
const kept = ({ workouts = {}, sessions = [], weekStart = 1, sessionInProgress }: Kept) =>
  JSON.stringify({
    version: 6,
    welcomeDismissed: true,
    exercises: [
      { id: 1, name: 'Push-ups', description: '', category: 'Chest', trackingTypes: ['reps'] },
      { id: 2, name: 'Plank', description: '', category: 'Abdomen', trackingTypes: ['time'] },
    ],
    nextExerciseId: 3,
    deletedExercises: [],
    workouts,
    nextItemId: 50,
    settings: {
      units: { distance: 'miles', weight: 'pounds' },
      weekStart,
      defaultRest: 60,
      automaticRests: true,
    },
    sessions: Object.fromEntries(sessions.map((each: any) => [each.day, each])),
    sessionInProgress: sessionInProgress ?? null,
  });

/** Opens the calendar on Thursday 24 December 2026, at nine. */
async function openCalendar(what: Kept = {}, now = '2026-12-24T09:00') {
  const phone = fakePhone({ now, stored: kept(what) });
  const app = await openApp(phone);
  await openTab('Calendar');
  return { phone, app };
}

const isShowing = (month: string) => expect(screen.getByRole('header', { name: month })).toBeVisible();
const DAY = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day \d+ /;
/** What a screen reader says for every day on show, in order. */
const days = () => screen.getAllByRole('button', { name: DAY }).map((day) => day.props.accessibilityLabel as string);
/** Which column a day is in, from 0. */
function columnOf(label: string) {
  const day = screen.getByRole('button', { name: label });
  return day.parent!.children.indexOf(day);
}
const headings = () => screen.getAllByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/).map((each) => each.props.children);
const midnight = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));

describe('What each day says', () => {
  const label = (day: string) => days().find((each) => each.startsWith(day));

  test('planned, completed, Ended Early, Missed or nothing', async () => {
    await openCalendar({
      workouts: { '2026-12-20': PLAN, '2026-12-21': PLAN, '2026-12-22': PLAN, '2026-12-24': PLAN, '2026-12-26': PLAN },
      sessions: [
        session('2026-12-20', [pushUps(10), plank(60, 60)]),
        session('2026-12-22', [pushUps(10), plank()], { reason: null }),
        session('2026-12-23', [pushUps(10)]), // Its plan was emptied afterwards
      ],
    });
    expect(label('Saturday 19')).toBe('Saturday 19 December, nothing planned');
    expect(label('Sunday 20')).toBe('Sunday 20 December, completed');
    expect(label('Monday 21')).toBe('Monday 21 December, missed');
    expect(label('Tuesday 22')).toBe('Tuesday 22 December, ended early');
    expect(label('Wednesday 23')).toBe('Wednesday 23 December, completed');
    expect(label('Thursday 24')).toBe('Thursday 24 December, today, planned');
    expect(label('Friday 25')).toBe('Friday 25 December, nothing planned');
    expect(label('Saturday 26')).toBe('Saturday 26 December, planned');
  });

  test('a Session in which no Exercise was finished is not completed, nor Missed', async () => {
    await openCalendar({
      workouts: { '2026-12-21': PLAN, '2026-12-22': PLAN, '2026-12-23': PLAN },
      sessions: [
        session('2026-12-21', [skipped(pushUps()), skipped(plank())]),
        session('2026-12-22', [skipped(pushUps()), plank(60)]),
        session('2026-12-23', [pushUps(), plank()], { reason: 'Felt ill' }),
      ],
    });
    expect(label('Monday 21')).toBe('Monday 21 December, no exercise finished');
    expect(label('Tuesday 22')).toBe('Tuesday 22 December, no exercise finished');
    expect(label('Wednesday 23')).toBe('Wednesday 23 December, ended early');
  });

  test('today stays planned while its Workout can still be started, and is over once something was done', async () => {
    const { phone } = await openCalendar({
      workouts: { '2026-12-24': PLAN },
      sessions: [session('2026-12-24', [pushUps(), plank()], { reason: null })],
    });
    expect(label('Thursday 24')).toBe('Thursday 24 December, today, planned');
    await midnight(phone, '2026-12-25T00:00');
    expect(label('Thursday 24')).toBe('Thursday 24 December, ended early');
  });

  test('today is Missed only once the day is over', async () => {
    const { phone } = await openCalendar({ workouts: { '2026-12-24': PLAN } }, '2026-12-24T23:59:59');
    expect(label('Thursday 24')).toBe('Thursday 24 December, today, planned');
    await midnight(phone, '2026-12-25T00:00:00');
    expect(label('Thursday 24')).toBe('Thursday 24 December, missed');
    expect(label('Friday 25')).toBe('Friday 25 December, today, nothing planned');
  });

  test('a Session in progress says so, also after midnight, until it is over', async () => {
    const { phone } = await openCalendar({ workouts: { '2026-12-24': PLAN } }, '2026-12-24T23:59:30');
    await openTab('Today');
    await tap('Start workout');
    await pressBack();
    await openTab('Calendar');
    expect(label('Thursday 24')).toBe('Thursday 24 December, today, in progress');

    await passTime(phone, 60);
    expect(label('Thursday 24')).toBe('Thursday 24 December, in progress');
    await tap('Thursday 24 December, in progress');
    await tap('Return to workout');
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('End early');
    await tap('End workout');
    await passTime(phone, 1);
    await tap('Done');
    shows('Ended early');
    await tap('Back');
    expect(label('Thursday 24')).toBe('Thursday 24 December, ended early');
  });

  test('a legend explains the marks, with those for rarer days only when they are there', async () => {
    const { app } = await openCalendar();
    const legend = () => within(screen.getByLabelText('What the marks mean'));
    for (const name of ['Planned', 'Completed', 'Ended early', 'Missed']) {
      expect(legend().getByText(name)).toBeVisible();
    }
    expect(legend().queryByText('No exercise finished')).toBeNull();
    await app.close();

    await openCalendar({ sessions: [session('2026-12-21', [skipped(pushUps())])] });
    expect(legend().getByText('No exercise finished')).toBeVisible();
    await tap('Next month');
    expect(legend().queryByText('No exercise finished')).toBeNull();
  });
});

describe('Months', () => {
  test('it opens on this month, goes back and forth over the new year, and returns to today', async () => {
    await openCalendar();
    isShowing('December 2026');
    expect(days()).toHaveLength(31);
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();

    await tap('Next month');
    isShowing('January 2027');
    expect(days()[0]).toBe('Friday 1 January, nothing planned');
    expect(days()).toHaveLength(31);
    expect(days().filter((day) => day.includes('today'))).toEqual([]);

    await tap('Previous month');
    isShowing('December 2026');
    expect(screen.queryByRole('button', { name: 'Back to today' })).toBeNull();
    await tap('Previous month');
    isShowing('November 2026');
    expect(days()).toHaveLength(30);

    await tap('Back to today');
    isShowing('December 2026');
    expect(days()).toContain('Thursday 24 December, today, nothing planned');
  });

  test.each([
    ['2028-02-10', 29, 'Tuesday 1 February', 'Tuesday 29 February'], // A leap year
    ['2027-02-10', 28, 'Monday 1 February', 'Sunday 28 February'],
    ['2100-02-10', 28, 'Monday 1 February', 'Sunday 28 February'], // Not a leap year
    ['2026-11-10', 30, 'Sunday 1 November', 'Monday 30 November'], // The clocks go back
    ['2027-03-10', 31, 'Monday 1 March', 'Wednesday 31 March'], // The clocks go forward
  ])('the month around %s has %i days, from %s to %s', async (today, count, first, last) => {
    await openCalendar({}, `${today}T09:00`);
    expect(days()).toHaveLength(count);
    expect(days()[0]).toBe(`${first}, nothing planned`);
    expect(days().at(-1)).toBe(`${last}, nothing planned`);
    expect(days().map((day) => Number(day.split(' ')[1]))).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31].slice(0, count),
    );
  });

  test('days are right on both sides of a clock change', async () => {
    // In New York, Sunday 1 November 2026 lasts 25 hours and Sunday 14 March 2027 lasts 23
    const { phone } = await openCalendar({ workouts: { '2026-11-01': PLAN } }, '2026-11-01T23:59:59');
    expect(days()[0]).toBe('Sunday 1 November, today, planned');
    await midnight(phone, '2026-11-02T00:00:00');
    expect(days().slice(0, 2)).toEqual(['Sunday 1 November, missed', 'Monday 2 November, today, nothing planned']);

    await midnight(phone, '2027-03-14T00:00:00');
    isShowing('March 2027');
    expect(days()[13]).toBe('Sunday 14 March, today, nothing planned');
    await midnight(phone, '2027-03-14T23:59:59');
    expect(days()[13]).toBe('Sunday 14 March, today, nothing planned');
    await midnight(phone, '2027-03-15T00:00:00');
    expect(days()[14]).toBe('Monday 15 March, today, nothing planned');
  });

  test('left open over the new year, it moves on to January', async () => {
    const { phone } = await openCalendar({}, '2026-12-31T23:59:59');
    await midnight(phone, '2027-01-01T00:00:00');
    isShowing('January 2027');
    expect(days()[0]).toBe('Friday 1 January, today, nothing planned');
  });

  test('weeks start on the day chosen in Settings', async () => {
    await openCalendar();
    expect(headings()).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(columnOf('Tuesday 1 December, nothing planned')).toBe(1);
    expect(columnOf('Sunday 6 December, nothing planned')).toBe(6);
    expect(columnOf('Monday 7 December, nothing planned')).toBe(0);

    await openTab('Settings');
    await choose('radio', 'Sunday');
    await openTab('Calendar');
    expect(headings()).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(columnOf('Tuesday 1 December, nothing planned')).toBe(2);
    expect(columnOf('Sunday 6 December, nothing planned')).toBe(0);

    await openTab('Settings');
    await choose('radio', 'Saturday');
    await openTab('Calendar');
    expect(headings()).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    expect(columnOf('Tuesday 1 December, nothing planned')).toBe(3);
    expect(columnOf('Saturday 5 December, nothing planned')).toBe(0);
  });
});

describe('Opening a day', () => {
  test('a completed day shows its Session, its Workout, and planned and actual duration', async () => {
    await openCalendar({
      workouts: { '2026-12-20': PLAN },
      sessions: [session('2026-12-20', [pushUps(12), skipped(rest(2, 60)), plank(60, 45)])],
    });
    await tap('Sunday 20 December, completed');

    expect(screen.getByRole('header', { name: 'Sunday' })).toBeVisible();
    shows('20 December');
    shows('Completed');
    expect(screen.getByLabelText('Planned duration, about 5 minutes')).toBeVisible();
    expect(screen.getByLabelText('Actual duration, 4 minutes 32 seconds')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Push-ups, 12 reps' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, 1 minute, 45 seconds' })).toBeVisible();
    const plan = within(screen.getByLabelText('Workout'));
    expect(plan.getByLabelText('Push-ups, 10 reps, 1 set')).toBeVisible();
    expect(plan.getByLabelText('Rest for 60 seconds, after Push-ups')).toBeVisible();
    expect(plan.getByLabelText('Plank, 1 minute, 2 sets')).toBeVisible();

    await tap('Back');
    isShowing('December 2026');
  });

  test('one that Ended Early shows the reason, what was Skipped and what was never reached', async () => {
    await openCalendar({
      workouts: { '2026-12-22': PLAN },
      sessions: [
        session('2026-12-22', [pushUps(10), skipped(plank()), pushUps()], { reason: 'Felt dizzy' }),
      ],
    });
    await tap('Tuesday 22 December, ended early');
    shows('Ended early');
    shows('Reason: Felt dizzy');
    expect(screen.getByRole('button', { name: 'Push-ups, 10 reps' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plank, Skipped' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Push-ups, Not done' })).toBeVisible();
  });

  test('Results of a past day can be corrected, which changes what the day says', async () => {
    const { phone } = await openCalendar({
      workouts: { '2026-12-21': PLAN },
      sessions: [session('2026-12-21', [skipped(pushUps())])],
    });
    await tap('Monday 21 December, no exercise finished');
    await tap('Push-ups, Skipped');
    await type('Number of reps', '8');
    await tap('Save');
    expect(screen.getByRole('button', { name: 'Push-ups, 8 reps' })).toBeVisible();
    shows('Completed');
    await tap('Back');
    expect(days()[20]).toBe('Monday 21 December, completed');
    expect(saved(phone).plans[0].workouts['2026-12-21']).toEqual(PLAN);
  });

  test('a Missed day shows its plan, which can only be read', async () => {
    await openCalendar({ workouts: { '2026-12-21': { ...PLAN, time: '07:30' } } });
    await tap('Monday 21 December, missed');
    shows('Missed');
    shows('At 7:30 am');
    expect(screen.getByLabelText('Planned duration, about 5 minutes')).toBeVisible();
    expect(screen.queryByLabelText(/^Actual/)).toBeNull();
    expect(within(screen.getByLabelText('Workout')).queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Add exercise' })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(2); // Back, and logging it by hand
  });

  test('a past day with nothing planned offers nothing to add', async () => {
    await openCalendar();
    await tap('Saturday 19 December, nothing planned');
    shows('Nothing planned');
    expect(screen.queryByRole('button', { name: 'Add exercise' })).toBeNull();
  });

  test('a day in another year says which', async () => {
    await openCalendar();
    await tap('Next month');
    await tap('Friday 1 January, nothing planned');
    shows('1 January 2027');
  });

  test('planning more afterwards does not change what the Session was planned to take', async () => {
    await openCalendar({
      workouts: { '2026-12-24': { time: null, items: [PUSH_UPS] } },
      sessions: [session('2026-12-24', [pushUps(10)])],
    });
    await tap('Thursday 24 December, today, completed');
    // Its plan is over with it, and what is added goes into another Workout
    await tap('Add another workout');
    await add('Plank', { Minutes: '20' });
    expect(workout()).toEqual(['Plank, 20 minutes, 1 set']);
    await choose('radio', 'Workout 1, completed');
    expect(screen.getByLabelText('Planned duration, about 1 minute')).toBeVisible();
  });
});

describe('Planning from the calendar', () => {
  test('a future day is planned with the same tools as today, and waits there', async () => {
    const { phone } = await openCalendar();
    await tap('Saturday 26 December, nothing planned');
    await add('Push-ups', { 'Number of reps': '10' });
    await add('Plank', { Minutes: '1' });
    expect(workout()).toEqual([
      'Push-ups, 10 reps, 1 set', 'Rest for 60 seconds, after Push-ups', 'Plank, 1 minute, 1 set',
    ]);

    const [from, to] = ['Plank, 1 minute, 1 set', 'Push-ups, 10 reps, 1 set'].map((name) =>
      topOf(screen.getByRole('button', { name }))!,
    );
    await drag('Plank, 1 minute, 1 set', to - from);
    await tap('Rest for 60 seconds, after Plank');
    await type('Rest in seconds', '30');
    await tap('Save');
    await tap('Push-ups, 10 reps, 1 set');
    await type('Sets', '2');
    await tap('Save');
    await tap('Set a time');
    await choose('radio', 'At a set time');
    await type('Hour', '7');
    await tap('Save');
    const planned = ['Plank, 1 minute, 1 set', 'Rest for 30 seconds, after Plank', 'Push-ups, 10 reps, 2 sets'];
    expect(workout()).toEqual(planned);
    shows('At 7:00 am');

    await tap('Back');
    expect(days()).toContain('Saturday 26 December, planned');
    await openTab('Today');
    shows('Nothing planned today');
    await midnight(phone, '2026-12-26T06:00');
    expect(workout()).toEqual(planned);
  });

  test('Exercises added to a day that has a Workout join it, and removing the last one empties the day', async () => {
    await openCalendar({ workouts: { '2027-01-31': { time: null, items: [PUSH_UPS] } } });
    await tap('Next month');
    await tap('Sunday 31 January, planned');
    await add('Plank', { Seconds: '45' });
    expect(workout()).toEqual([
      'Push-ups, 10 reps, 1 set', 'Rest for 60 seconds, after Push-ups', 'Plank, 45 seconds, 1 set',
    ]);
    for (const item of ['Push-ups, 10 reps, 1 set', 'Plank, 45 seconds, 1 set']) {
      await tap(item);
      await tap('Remove from workout');
    }
    shows('Nothing planned');
    await tap('Back');
    expect(days().at(-1)).toBe('Sunday 31 January, nothing planned');
  });
});

describe('Midnight, with something open', () => {
  test('a day becomes read-only while it is on show', async () => {
    const { phone } = await openCalendar({ workouts: { '2026-12-24': PLAN } }, '2026-12-24T23:59');
    await tap('Thursday 24 December, today, planned');
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeVisible();
    await midnight(phone, '2026-12-25T00:00');
    shows('Missed');
    expect(within(screen.getByLabelText('Workout')).queryAllByRole('button')).toEqual([]);
  });

  test.each([
    ['an item', 'Push-ups, 10 reps, 1 set'],
    ['a Rest', 'Rest for 60 seconds, after Push-ups'],
    ['the time', 'Set a time'],
    ['the choice of an Exercise', 'Add exercise'],
  ])('%s left open can no longer be saved', async (_, opens) => {
    const { phone } = await openCalendar({ workouts: { '2026-12-24': PLAN } }, '2026-12-24T23:59');
    await openTab('Today');
    await tap(opens);
    await midnight(phone, '2026-12-25T00:00');
    expect(screen.getByRole('header', { name: 'Day over' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    await tap('Go back');
    shows('Nothing planned today');
    expect(saved(phone).workouts).toEqual({ '2026-12-24': PLAN });
  });

  test('a tap in the moment before the screen notices changes nothing either', async () => {
    const { phone } = await openCalendar({ workouts: { '2026-12-24': PLAN } }, '2026-12-24T23:59:59');
    await openTab('Today');
    await tap('Push-ups, 10 reps, 1 set');
    await type('Number of reps', '99');
    phone.lock(); // The screen isn't told that time passes
    phone.moveClockTo('2026-12-25T00:00:00');
    await tap('Save');
    expect(saved(phone).workouts).toEqual({ '2026-12-24': PLAN });
  });
});
