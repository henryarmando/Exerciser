import { act, screen, within } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type } from './openApp';
import { exercise, passTime, rest, saved, shows } from './sessions';

const PUSH_UPS = exercise(1, 1, { type: 'reps', amount: 10 });
const PLANK = exercise(3, 2, { type: 'time', amount: 60, sets: 2 });
/** 10 reps of 3 seconds, a Rest of 60, and twice a minute with 60 between: 4 minutes 30 seconds */
const PLAN = { time: null, items: [PUSH_UPS, rest(2, 60), PLANK] };

const pushUps = (...reps: number[]) => ({
  ...PUSH_UPS,
  name: 'Push-ups',
  category: 'Chest',
  result: { sets: reps.map((each) => ({ reps: each })), weight: null },
  skipped: false,
});
const session = (day: string, items: object[], endedEarly: object | null = null) => ({
  day, startedAt: 5_000_000, duration: 272, endedEarly, items,
});

interface Kept {
  workouts?: Record<string, object>;
  sessions?: Record<string, object>;
  deletedExercises?: object[];
  units?: object;
}

/** What the version before Hand-Logged Sessions stored. */
const kept = ({ units, ...changes }: Kept) =>
  JSON.stringify({
    version: 8,
    welcomeDismissed: true,
    exercises: [
      { id: 1, name: 'Push-ups', description: '', category: 'Chest', trackingTypes: ['reps'] },
      { id: 2, name: 'Plank', description: '', category: 'Abdomen', trackingTypes: ['time'] },
      { id: 3, name: 'Run', description: '', category: 'Cardio', trackingTypes: ['time', 'distance'] },
    ],
    nextExerciseId: 5,
    deletedExercises: [],
    workouts: {},
    nextItemId: 50,
    settings: {
      units: units ?? { distance: 'miles', weight: 'pounds' },
      weekStart: 1,
      defaultRest: 60,
      automaticRests: true,
      streakRules: [{ from: null, rule: 'every-other-day' }],
    },
    sessions: {},
    sessionInProgress: null,
    ...changes,
  });

/** Opens a day from the calendar, on Thursday 24 December 2026 at nine. */
async function openDay(label: string, what: Kept = {}, now = '2026-12-24T09:00') {
  const phone = fakePhone({ now, stored: kept(what) });
  const app = await openApp(phone);
  await openTab('Calendar');
  await tap(label);
  return { phone, app };
}

const MISSED = 'Monday 21 December, missed';
const MISSED_PLAN = { workouts: { '2026-12-21': PLAN } };
const button = (name: string) => screen.queryByRole('button', { name });
const valueOf = (field: string) => screen.getByLabelText(field).props.value;
const isLabelled = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();
const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));

describe('Logging a day that is over', () => {
  test('starts from its plan, and saving that makes a Missed day completed', async () => {
    const { phone } = await openDay(MISSED, MISSED_PLAN);
    await tap('Log by hand');
    expect(button('Push-ups, 10 reps')).toBeVisible();
    expect(button('Plank, 2 sets of 1 minute')).toBeVisible();
    expect(screen.queryByText(/Rest for/)).toBeNull();
    expect([valueOf('Duration, minutes'), valueOf('Duration, seconds')]).toEqual(['5', '0']);
    await tap('Save');

    shows('Completed');
    shows('Logged by hand');
    isLabelled('Planned duration, about 5 minutes');
    isLabelled('Actual duration, 5 minutes');
    expect(button('Plank, 2 sets of 1 minute')).toBeVisible();
    expect(button('Log by hand')).toBeNull();
    await tap('Back');
    expect(button('Monday 21 December, completed')).toBeVisible();
    await openTab('Today');
    isLabelled('Ready for a new streak. Finish an exercise today to start one.'); // Two days off since

    expect(saved(phone).sessions).toEqual({
      '2026-12-21': {
        day: '2026-12-21',
        startedAt: null,
        duration: 300,
        endedEarly: null,
        handLogged: true,
        items: [
          pushUps(10),
          {
            ...PLANK, name: 'Plank', category: 'Abdomen', skipped: false,
            result: { sets: [{ time: 60 }, { time: 60 }], weight: null },
          },
        ],
      },
    });
    expect(saved(phone).workouts).toEqual({ '2026-12-21': PLAN });
  });

  test('Results, duration and exercises can differ from the plan', async () => {
    const { phone } = await openDay(MISSED, MISSED_PLAN);
    await tap('Log by hand');
    await tap('Push-ups, 10 reps');
    await type('Number of reps', '12');
    await type('Weight in pounds', '20');
    await tap('Add a set');
    expect(valueOf('Set 2, number of reps')).toBe('12');
    await type('Set 2, number of reps', '8');
    await tap('Save');
    expect(button('Push-ups, 12, 8 reps with 20 pounds')).toBeVisible();

    await tap('Plank, 2 sets of 1 minute');
    await tap('Remove from session');
    expect(button('Plank, 2 sets of 1 minute')).toBeNull();
    // 20 reps of 3 seconds, with 60 between the Sets
    expect(valueOf('Duration, minutes')).toBe('2');

    await tap('Add exercise');
    await tap('Plank');
    await type('Minutes', '1');
    await type('Seconds', '30');
    await tap('Save');
    // A Rest of 60 and 90 seconds more
    expect([valueOf('Duration, minutes'), valueOf('Duration, seconds')]).toEqual(['5', '0']);
    await type('Duration, minutes', '14');
    await type('Duration, seconds', '20');
    await tap('Plank, 1 minute 30 seconds');
    await type('Minutes', '3');
    await tap('Save');
    expect(valueOf('Duration, minutes')).toBe('14'); // What was typed is kept
    await tap('Save');

    expect(button('Push-ups, 12, 8 reps with 20 pounds')).toBeVisible();
    expect(button('Plank, 3 minutes 30 seconds')).toBeVisible();
    isLabelled('Actual duration, 14 minutes 20 seconds');
    const { sessions, nextItemId } = saved(phone);
    expect(sessions['2026-12-21'].items.map((item: any) => [item.id, item.target.type, item.target.amount, item.target.sets])).toEqual([
      [1, 'reps', 10, 1], // Still what was planned
      [50, 'time', 210, 1],
    ]);
    expect(nextItemId).toBe(51);
  });

  test('a Set left empty was not done, so that Exercise is not finished', async () => {
    await openDay(MISSED, { workouts: { '2026-12-21': { time: null, items: [PLANK] } } });
    await tap('Log by hand');
    await tap('Plank, 2 sets of 1 minute');
    await type('Set 2, minutes', '');
    await type('Set 2, seconds', '');
    await tap('Save');
    await tap('Save');
    expect(button('Plank, 1 minute, 1 of 2 sets')).toBeVisible();
    shows('No exercise finished');
  });

  test('without a plan it starts empty, and says what is missing', async () => {
    const { phone } = await openDay('Wednesday 23 December, nothing planned');
    await tap('Log by hand');
    await tap('Save');
    shows('To save, add at least one exercise and how long it took.');
    await tap('Add exercise');
    await tap('Push-ups');
    await tap('Save');
    shows('To save, add the reps.');
    await type('Number of reps', '30');
    await tap('Save');
    expect(screen.queryByText(/To save, add/)).toBeNull();
    expect(valueOf('Duration, minutes')).toBe('2'); // 90 seconds
    await type('Duration, minutes', '0');
    shows('To save, add how long it took.');
    expect(saved(phone).sessions).toEqual({});
    await type('Duration, seconds', '45');
    await tap('Save');

    shows('Completed');
    isLabelled('Actual duration, 45 seconds');
    expect(screen.queryByLabelText(/^Planned duration/)).toBeNull();
    await tap('Back');
    await openTab('Today');
    isLabelled('Streak: 1 workout day');
  });

  test('a run can have both its distance and its time, in the chosen units', async () => {
    const { phone } = await openDay('Wednesday 23 December, nothing planned', {
      units: { distance: 'kilometres', weight: 'kilograms' },
    });
    await tap('Log by hand');
    await tap('Add exercise');
    await tap('Run');
    await choose('radio', 'Distance');
    await type('Minutes', '27');
    await tap('Save');
    shows('To save, add a distance.');
    await type('Kilometres', '5.25');
    await type('Weight in kilograms', '2.5');
    await tap('Save');
    expect(valueOf('Duration, minutes')).toBe('27'); // Its own time, not a guess from the distance
    await tap('Save');
    expect(button('Run, 5.25 kilometres in 27 minutes with 2.5 kilograms')).toBeVisible();
    expect(saved(phone).sessions['2026-12-23'].items[0].result).toEqual({
      sets: [{ distance: 5250, time: 1620 }],
      weight: 2.5,
    });
  });

  test('an Exercise can be made on the way', async () => {
    await openDay('Wednesday 23 December, nothing planned');
    await tap('Log by hand');
    await tap('Add exercise');
    await tap('New exercise');
    await type('Name', 'Squats');
    await choose('radio', 'Legs');
    await choose('checkbox', 'Reps');
    await tap('Save');
    await tap('Squats');
    await type('Number of reps', '15');
    await tap('Save');
    expect(button('Squats, 15 reps')).toBeVisible();
  });

  test('a deleted Exercise that was planned can still be logged', async () => {
    await openDay(MISSED, {
      workouts: { '2026-12-21': { time: null, items: [exercise(1, 4, { type: 'reps', amount: 6 })] } },
      deletedExercises: [{ id: 4, name: 'TRX rows', description: '', category: 'Arms', trackingTypes: ['reps'] }],
    });
    await tap('Log by hand');
    await tap('TRX rows, 6 reps');
    await type('Number of reps', '7');
    await tap('Save');
    await tap('Save');
    expect(button('TRX rows, 7 reps')).toBeVisible();
  });
});

describe('Which days can be logged', () => {
  test('never a day to come', async () => {
    await openDay('Friday 25 December, planned', { workouts: { '2026-12-25': PLAN } });
    expect(button('Log by hand')).toBeNull();
    await tap('Back');
    await tap('Saturday 26 December, nothing planned');
    expect(button('Log by hand')).toBeNull();
  });

  test('today, after which Today says the Workout is done', async () => {
    await openDay('Thursday 24 December, today, planned', { workouts: { '2026-12-24': PLAN } });
    await tap('Log by hand');
    await type('Duration, minutes', '20');
    await tap('Save');
    shows('Completed');
    await tap('Back');
    await openTab('Today');
    shows("✓ Today's workout is done, in 20 minutes.");
    expect(button('Start workout')).toBeNull();
    isLabelled('Streak: 1 workout day');
    await openTab('Reports');
    isLabelled('Workouts done: 1');
    isLabelled('Total time: 20 minutes');
  });

  test('today with nothing planned, which Today knows too', async () => {
    await openDay('Thursday 24 December, today, nothing planned');
    await tap('Log by hand');
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '40');
    await tap('Save');
    await tap('Save');
    await tap('Back');
    await openTab('Today');
    shows("✓ Today's workout is done, in 2 minutes.");
    expect(screen.queryByText('Nothing planned today')).toBeNull();
    expect(button('Add exercise')).toBeNull();
  });

  test('not one with a Session already, unless nothing was done in it', async () => {
    const { phone } = await openDay('Monday 21 December, ended early', {
      ...MISSED_PLAN,
      sessions: {
        '2026-12-21': session('2026-12-21', [pushUps()], { reason: null }),
        '2026-12-22': session('2026-12-22', [pushUps(10)]),
      },
    });
    await tap('Log by hand');
    await tap('Save');
    shows('Completed');
    expect(saved(phone).sessions['2026-12-21'].endedEarly).toBeNull();
    await tap('Back');
    await tap('Tuesday 22 December, completed');
    expect(button('Log by hand')).toBeNull();
    expect(button('Edit session')).toBeNull();
    expect(screen.queryByText('Logged by hand')).toBeNull();
  });

  test('not one with a Session going on', async () => {
    const { phone } = await openDay('Thursday 24 December, today, planned', { workouts: { '2026-12-24': PLAN } });
    await tap('Back');
    await openTab('Today');
    await tap('Start workout');
    await passTime(phone, 5);
    await pressBack();
    await openTab('Calendar');
    await tap('Thursday 24 December, today, in progress');
    expect(button('Return to workout')).toBeVisible();
    expect(button('Log by hand')).toBeNull();
  });
});

describe('A Hand-Logged Session', () => {
  async function logged(what: Kept = MISSED_PLAN, label = MISSED) {
    const opened = await openDay(label, what);
    await tap('Log by hand');
    await tap('Save');
    return opened;
  }

  test('can be edited, and keeps its own copy of an Exercise renamed or deleted since', async () => {
    const { phone } = await logged();
    await tap('Back');
    await openTab('Exercises');
    await tap('Push-ups');
    await type('Name', 'Press-ups');
    await tap('Save');
    await tap('Plank');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Calendar');
    await tap('Monday 21 December, completed');
    await tap('Edit session');
    expect(valueOf('Duration, minutes')).toBe('5');
    await tap('Push-ups, 10 reps');
    expect(screen.getByRole('header', { name: 'Push-ups' })).toBeVisible();
    await type('Number of reps', '11');
    await tap('Save');
    await tap('Plank, 2 sets of 1 minute');
    await type('Set 2, seconds', '30');
    await tap('Save');
    await type('Duration, minutes', '9');
    await tap('Save');

    expect(button('Push-ups, 11 reps')).toBeVisible();
    expect(button('Plank, 1 minute, 1 minute 30 seconds')).toBeVisible();
    isLabelled('Actual duration, 9 minutes');
    expect(saved(phone).sessions['2026-12-21'].items.map((item: any) => item.name)).toEqual(['Push-ups', 'Plank']);
    // Its rows lead to the same form
    await tap('Push-ups, 11 reps');
    expect(button('Delete session')).toBeVisible();
  });

  test('an Exercise that was not planned is finished however many Sets it is changed to', async () => {
    await openDay('Wednesday 23 December, nothing planned');
    await tap('Log by hand');
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '30');
    await tap('Add a set');
    await tap('Save');
    await tap('Save');
    await tap('Edit session');
    await tap('Push-ups, 2 sets of 30');
    await type('Set 2, number of reps', '');
    await tap('Save');
    await tap('Save');
    expect(button('Push-ups, 30 reps')).toBeVisible();
    shows('Completed');
  });

  test('can be deleted after confirming, and the day is Missed again', async () => {
    const { phone } = await logged();
    await tap('Edit session');
    await tap('Delete session');
    shows("Delete this session? You can't undo this.");
    await tap('Keep it');
    await tap('Delete session');
    await tap('Delete');
    shows('Missed');
    expect(button('Log by hand')).toBeVisible();
    expect(saved(phone).sessions).toEqual({});
  });

  test('deleted from a day without a plan, leaves nothing', async () => {
    const what = { sessions: { '2026-12-23': { ...session('2026-12-23', [pushUps(10)]) } } };
    const stored = JSON.parse(kept(what));
    stored.version = 10;
    stored.sessions['2026-12-23'].handLogged = true;
    const phone = fakePhone({ now: '2026-12-24T09:00', stored: JSON.stringify(stored) });
    await openApp(phone);
    isLabelled('Streak: 1 workout day');
    await openTab('Calendar');
    await tap('Wednesday 23 December, completed');
    await tap('Edit session');
    await tap('Delete session');
    await tap('Delete');
    shows('Nothing planned');
    await tap('Back');
    await openTab('Today');
    isLabelled('Ready for a new streak. Finish an exercise today to start one.');
  });

  test('deleted from today, lets the Workout be started again', async () => {
    await logged({ workouts: { '2026-12-24': PLAN } }, 'Thursday 24 December, today, planned');
    await tap('Edit session');
    await tap('Delete session');
    await tap('Delete');
    shows('Planned');
    await tap('Back');
    await openTab('Today');
    expect(button('Start workout')).toBeVisible();
  });
});

describe('Leaving the form', () => {
  test('asks first if something was entered', async () => {
    await openDay(MISSED, MISSED_PLAN);
    await tap('Log by hand');
    await tap('Cancel'); // Nothing entered yet
    await tap('Log by hand');
    await type('Duration, minutes', '25');
    await pressBack();
    shows('Leave without saving?');
    await tap('Keep editing');
    expect(valueOf('Duration, minutes')).toBe('25');
    await tap('Cancel');
    await tap('Leave');
    shows('Missed');
    await tap('Log by hand');
    expect(valueOf('Duration, minutes')).toBe('5');
  });

  test('also after changing an Exercise, but leaving that one unchanged asks nothing', async () => {
    await openDay(MISSED, MISSED_PLAN);
    await tap('Log by hand');
    await tap('Push-ups, 10 reps');
    await pressBack();
    await pressBack();
    shows('Missed');
    await tap('Log by hand');
    await tap('Push-ups, 10 reps');
    await tap('Remove from session');
    await pressBack();
    shows('Leave without saving?');
  });

  test('open over midnight, it still logs the day it was opened for', async () => {
    const { phone } = await openDay(
      'Thursday 24 December, today, planned',
      { workouts: { '2026-12-24': PLAN } },
      '2026-12-24T23:58',
    );
    await tap('Log by hand');
    await type('Duration, minutes', '7');
    await tap('Add exercise');
    await moveTo(phone, '2026-12-25T00:01');
    await tap('Push-ups');
    await type('Number of reps', '5');
    await tap('Save');
    expect(valueOf('Duration, minutes')).toBe('7');
    await tap('Save');
    shows('Completed');
    expect(within(screen.getByLabelText('Workout')).queryAllByRole('button')).toEqual([]);
    expect(Object.keys(saved(phone).sessions)).toEqual(['2026-12-24']);
    expect(saved(phone).sessions['2026-12-24'].items).toHaveLength(3);
  });
});

test('Sessions from the version before are kept, as done with the app', async () => {
  const { phone } = await openDay('Tuesday 22 December, completed', {
    sessions: { '2026-12-22': session('2026-12-22', [pushUps(10)]) },
  });
  await tap('Push-ups, 10 reps');
  await type('Number of reps', '9');
  await tap('Save');
  expect(saved(phone).version).toBe(11);
  expect(saved(phone).sessions['2026-12-22']).toEqual({
    ...session('2026-12-22', [pushUps(9)]),
    handLogged: false,
  });
});
