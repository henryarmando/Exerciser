import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type } from './openApp';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, saved, shows } from './sessions';

// In December 2026 the 24th is a Thursday.

const WORKOUT = "Time for your workout. It's ready when you are.";
const NUDGE = "Keep your streak going. You're at";

const finished = (day: string) => ({
  day,
  startedAt: new Date(`${day}T08:00`).getTime(),
  duration: 60,
  endedEarly: null,
  handLogged: false,
  items: [
    { ...PUSH_UPS, name: 'Push-ups', category: 'Chest', result: { sets: [{ reps: 10 }], weight: null }, skipped: false },
  ],
});

interface Plan {
  /** Days with push-ups at a time, or at Any Time if null. */
  workouts?: Record<string, string | null>;
  workoutDays?: string[];
  rule?: 'every-day' | 'every-other-day';
}

/** What the version before reminders, or an older one, stored. */
const storedWith = ({ workouts = {}, workoutDays = [], rule = 'every-other-day' }: Plan) => {
  const base = JSON.parse(planned());
  return JSON.stringify({
    ...base,
    workouts: Object.fromEntries(
      Object.entries(workouts).map(([day, time]) => [day, { time, items: [PUSH_UPS] }]),
    ),
    sessions: Object.fromEntries(workoutDays.map((day) => [day, finished(day)])),
    settings: { ...base.settings, streakRules: [{ from: null, rule }] },
  });
};

/** Opens the app on Thursday at nine, with notifications allowed before. */
async function open(plan: Plan, options: Parameters<typeof fakePhone>[0] = {}) {
  const phone = fakePhone({ stored: storedWith(plan), ...options });
  phone.changeNotificationAccess(true);
  return { phone, app: await openApp(phone) };
}

const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));
const blocked = () => screen.queryByText('Your phone is holding reminders back');

/** Opens Push-ups from the plan, or from the library. */
const openPushUps = () => tap(screen.getByRole('button', { name: /^Push-ups/ }).props.accessibilityLabel);

/** Sets the time of today's Workout, or changes it. */
async function setTime(hour: string, half: 'am' | 'pm', days?: string) {
  await tap(screen.queryByRole('button', { name: 'Set a time' }) ? 'Set a time' : 'Change time');
  await choose('radio', 'At a set time');
  await type('Hour', hour);
  await choose('radio', half);
  if (days) await choose('radio', days);
  await tap('Save');
}

describe('At the set time of a Workout', () => {
  test('one arrives to the second, once, with the app closed', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': '17:30', '2026-12-26': '06:05' } });
    await app.close();
    phone.moveClockTo('2026-12-24T17:29:59');
    expect(phone.reminded).toEqual([]);
    phone.moveClockTo('2026-12-24T17:30');
    expect(phone.reminded).toEqual([`2026-12-24 17:30:00 ${WORKOUT}`]);
    expect(phone.remindersOnShow()).toEqual(['Time for your workout']);
    phone.moveClockTo('2026-12-31T12:00');
    expect(phone.reminded).toEqual([`2026-12-24 17:30:00 ${WORKOUT}`, `2026-12-26 06:05:00 ${WORKOUT}`]);
    expect(phone.remindersOnShow()).toEqual([]); // It spoke of a day that is over
  });

  test('none for Any Time', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': null, '2026-12-25': null } });
    await app.close();
    phone.moveClockTo('2026-12-31T12:00');
    expect(phone.reminded).toEqual([]);
  });

  test('a Workout that Repeats daily has one every day, also where clocks change', async () => {
    const { phone, app } = await open({ workouts: { '2026-10-30': null } }, { now: '2026-10-30T09:00' });
    await openPushUps();
    await choose('radio', 'Daily');
    await tap('Save');
    await setTime('7', 'am', 'This and all future days'); // Already past today
    await app.close();
    phone.moveClockTo('2026-11-02T12:00'); // Clocks went back an hour on 1 November
    expect(phone.reminded).toEqual([
      `2026-10-31 07:00:00 ${WORKOUT}`, `2026-11-01 07:00:00 ${WORKOUT}`, `2026-11-02 07:00:00 ${WORKOUT}`,
    ]);
  });

  test("a Workout that Repeats monthly has one, though the app isn't opened in between", async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': null } });
    await openPushUps();
    await choose('radio', 'Monthly');
    await tap('Save');
    await setTime('6', 'pm', 'This and all future days');
    await app.close();
    phone.moveClockTo('2027-02-28T12:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 18:00:00 ${WORKOUT}`, `2027-01-24 18:00:00 ${WORKOUT}`, `2027-02-24 18:00:00 ${WORKOUT}`,
    ]);
  });

  test('changing the time moves it, and removing the Workout takes it away', async () => {
    const { phone } = await open({ workouts: { '2026-12-24': '10:00' } });
    await setTime('11', 'am');
    await moveTo(phone, '2026-12-24T10:30');
    expect(phone.reminded).toEqual([]);
    await setTime('10', 'am'); // Past already
    await moveTo(phone, '2026-12-24T10:45');
    expect(phone.reminded).toEqual([]);
    await setTime('11', 'am');
    await openPushUps();
    await tap('Remove from workout');
    shows('Nothing planned today');
    await moveTo(phone, '2026-12-24T23:00');
    expect(phone.reminded).toEqual([]);
  });

  test('changing the time after it arrived takes the old one off the screen and brings a new one', async () => {
    const { phone } = await open({ workouts: { '2026-12-24': '10:00' } });
    await moveTo(phone, '2026-12-24T10:05');
    expect(phone.remindersOnShow()).toEqual(['Time for your workout']);
    await setTime('11', 'am');
    expect(phone.remindersOnShow()).toEqual([]);
    await moveTo(phone, '2026-12-24T12:00');
    expect(phone.reminded).toEqual([`2026-12-24 10:00:00 ${WORKOUT}`, `2026-12-24 11:00:00 ${WORKOUT}`]);
  });

  test('none once the Workout is under way or done, and the one on show goes', async () => {
    const { phone } = await open({ workouts: { '2026-12-24': '09:10', '2026-12-25': '09:10' } });
    await moveTo(phone, '2026-12-24T09:15');
    expect(phone.remindersOnShow()).toEqual(['Time for your workout']);
    await tap('Start workout');
    expect(phone.remindersOnShow()).toEqual([]);
    await passTime(phone, 5);
    await tap('Complete exercise');
    isDoing('Workout complete');
    await passTime(phone, 1);
    await tap('Done');
    await moveTo(phone, '2026-12-25T12:00');
    expect(phone.reminded).toEqual([`2026-12-24 09:10:00 ${WORKOUT}`, `2026-12-25 09:10:00 ${WORKOUT}`]);
  });

  test('none after doing it before its time', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': '10:00' } });
    await tap('Start workout');
    await passTime(phone, 5);
    await tap('Complete exercise');
    await app.close();
    phone.moveClockTo('2026-12-25T18:00');
    expect(phone.reminded).toEqual([]);
  });

  test('none for a plan emptied by deleting the Exercise', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': '10:00', '2026-12-25': '10:00' } });
    await openTab('Exercises');
    await openPushUps();
    await tap('Delete exercise');
    await tap('Delete');
    await app.close();
    phone.moveClockTo('2026-12-26T12:00');
    expect(phone.reminded).toEqual([]);
  });

  test('tapping one opens Today, whatever was on screen', async () => {
    const { phone } = await open({ workouts: { '2026-12-24': '10:00' } });
    await openTab('Settings');
    await tap('Rest length, 60 seconds');
    await moveTo(phone, '2026-12-24T10:00');
    await act(async () => phone.openReminder());
    expect(screen.getByRole('button', { name: 'Start workout' })).toBeVisible();
    expect(screen.queryByText('How long new rests are')).toBeNull();
  });
});

describe('The evening nudge', () => {
  test("comes at seven on the day that would break the Streak, also if the app isn't opened that day", async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-22', '2026-12-24'] });
    await app.close();
    phone.moveClockTo('2026-12-31T12:00');
    // The 25th may be a Rest Day. After the 26th there is no Streak left to lose
    expect(phone.reminded).toEqual([
      `2026-12-26 19:00:00 ${NUDGE} 2 workout days. Finish one exercise today to keep it going.`,
    ]);
  });

  test('by the rule every day, comes the day after', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-24'], rule: 'every-day' });
    await app.close();
    phone.moveClockTo('2026-12-31T12:00');
    expect(phone.reminded).toEqual([
      `2026-12-25 19:00:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('follows a change of rule at once', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-23'] });
    await openTab('Settings');
    await choose('radio', 'Every day');
    await app.close();
    phone.moveClockTo('2026-12-31T12:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 19:00:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('never comes without a Streak', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': null }, workoutDays: ['2026-12-20'] });
    await app.close();
    phone.moveClockTo('2026-12-31T12:00');
    expect(phone.reminded).toEqual([]);
  });

  test("doesn't come once an Exercise was finished, also in a Workout ended early", async () => {
    const stored = JSON.parse(storedWith({ workoutDays: ['2026-12-22'] }));
    stored.workouts = { '2026-12-24': { time: '18:00', items: [PUSH_UPS, PLANK] } };
    const { phone, app } = await open({}, { stored: JSON.stringify(stored) });
    await tap('Start workout');
    await passTime(phone, 5);
    await tap('Complete exercise');
    await tap('End early');
    await tap('End workout');
    await app.close();
    phone.moveClockTo('2026-12-25T23:00');
    expect(phone.reminded).toEqual([]);
  });

  test('comes after a Workout ended early with nothing done, and so does its own reminder', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '18:00' } });
    await tap('Start workout');
    await passTime(phone, 5);
    await tap('End early');
    await tap('End workout');
    await app.close();
    phone.moveClockTo('2026-12-24T23:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 18:00:00 ${WORKOUT}`,
      `2026-12-24 19:00:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('names the Workout still to come when it is planned for later', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '20:15' } });
    await app.close();
    phone.moveClockTo('2026-12-24T23:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 19:00:00 ${NUDGE} 1 workout day. Your workout at 8:15 pm can keep it going.`,
      `2026-12-24 20:15:00 ${WORKOUT}`,
    ]);
  });

  test('is one with the reminder of a Workout at the same time', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '19:00' } });
    await app.close();
    phone.moveClockTo('2026-12-24T23:00');
    expect(phone.reminded).toEqual([
      '2026-12-24 19:00:00 Time for your workout. Finish one exercise today to keep your streak of 1 workout day.',
    ]);
  });

  test('waits during a Session, and comes if that was abandoned without an Exercise finished', async () => {
    const { phone, app } = await open(
      { workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '19:00' } },
      { now: '2026-12-24T18:55' },
    );
    await tap('Start workout');
    await passTime(phone, 600);
    expect(phone.reminded).toEqual([]);
    await app.close(); // Killed by the phone
    phone.moveClockTo('2026-12-24T23:00');
    // An hour after the push-ups began at 18:55:03
    expect(phone.reminded).toEqual([
      `2026-12-24 19:55:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('comes at its usual time for a Session abandoned in the morning', async () => {
    const { phone, app } = await open({ workoutDays: ['2026-12-22'], workouts: { '2026-12-24': null } });
    await tap('Start workout');
    await passTime(phone, 30);
    await app.close();
    phone.moveClockTo('2026-12-25T23:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 19:00:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });
});

describe('The phone', () => {
  test('keeps reminders through a restart, shows one missed that day late, and never on another day', async () => {
    const { phone, app } = await open({
      workouts: { '2026-12-24': '10:00', '2026-12-25': '10:00', '2026-12-26': '10:00', '2026-12-28': '10:00' },
    });
    await app.close();
    phone.restart('2026-12-24T10:20');
    phone.restart('2026-12-24T10:30');
    phone.restart('2026-12-26T00:30'); // Off all of the 25th
    phone.moveClockTo('2026-12-28T12:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 10:20:00 ${WORKOUT}`, `2026-12-26 10:00:00 ${WORKOUT}`, `2026-12-28 10:00:00 ${WORKOUT}`,
    ]);
  });

  test('goes by its own clock when that is changed, and shows none twice', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-24': '10:00', '2026-12-25': '10:00' } });
    await app.close();
    phone.changeClockTo('2026-12-24T11:00'); // As in another time zone
    phone.changeClockTo('2026-12-24T08:00');
    phone.moveClockTo('2026-12-24T12:00');
    expect(phone.reminded).toEqual([`2026-12-24 11:00:00 ${WORKOUT}`]);
    phone.moveClockTo('2026-12-25T12:00');
    expect(phone.reminded).toEqual([`2026-12-24 11:00:00 ${WORKOUT}`, `2026-12-25 10:00:00 ${WORKOUT}`]);
  });

  test('shows each reminder once, however often the app saves something around its time', async () => {
    const { phone } = await open(
      { workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '18:30' } },
      { now: '2026-12-24T18:25' },
    );
    await openTab('Settings');
    for (const unit of ['Kilograms', 'Pounds', 'Kilograms', 'Pounds']) {
      await choose('radio', unit);
      await passTime(phone, 120);
    }
    expect(phone.reminded).toEqual([`2026-12-24 18:30:00 ${WORKOUT}`]);
    await openTab('Today');
    await tap('Start workout'); // At 18:33, and it is saved every ten seconds
    await moveTo(phone, '2026-12-24T23:00');
    expect(phone.reminded).toEqual([
      `2026-12-24 18:30:00 ${WORKOUT}`,
      `2026-12-24 19:33:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('is told of days further ahead after midnight', async () => {
    const { phone, app } = await open({ workouts: { '2026-12-25': '10:00', '2027-03-24': '10:00' } }); // 90 days on
    await moveTo(phone, '2026-12-25T00:00');
    await app.close();
    phone.moveClockTo('2027-03-25T12:00');
    expect(phone.reminded).toEqual([`2026-12-25 10:00:00 ${WORKOUT}`, `2027-03-24 10:00:00 ${WORKOUT}`]);
  });
});

describe('Settings', () => {
  const openSettings = async (plan: Plan = {}, options: Parameters<typeof open>[1] = {}) => {
    const opened = await open(plan, options);
    await openTab('Settings');
    return opened;
  };

  test('each reminder has its own switch, on at first', async () => {
    const plan = { workoutDays: ['2026-12-22'], workouts: { '2026-12-24': '10:00' } };
    const { phone, app } = await openSettings(plan);
    expect(screen.getByRole('switch', { name: "At a workout's set time" })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Evening nudge' })).toBeChecked();
    await choose('switch', 'Evening nudge');
    expect(screen.queryByRole('button', { name: /^Time of the nudge/ })).toBeNull();
    await app.close();
    phone.moveClockTo('2026-12-25T00:00');
    expect(phone.reminded).toEqual([`2026-12-24 10:00:00 ${WORKOUT}`]);

    const second = await openSettings(plan);
    await choose('switch', "At a workout's set time");
    await second.app.close();
    second.phone.moveClockTo('2026-12-25T00:00');
    expect(second.phone.reminded).toEqual([
      `2026-12-24 19:00:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
    await openApp(second.phone);
    await openTab('Settings');
    expect(screen.getByRole('switch', { name: "At a workout's set time" })).not.toBeChecked();
  });

  test('the evening time can be changed, and one that is past today starts with the next day at risk', async () => {
    const { phone } = await openSettings({ workoutDays: ['2026-12-22'] });
    await tap('Time of the nudge, 7:00 pm');
    await type('Hour', '13');
    await tap('Save');
    shows('To save, add an hour from 1 to 12 and minutes from 0 to 59.');
    await type('Hour', '9');
    await type('Minute', '30');
    await tap('Save');
    await tap('Time of the nudge, 9:30 pm');
    await type('Hour', '8');
    await choose('radio', 'am');
    await tap('Save');
    await moveTo(phone, '2026-12-24T23:00');
    expect(phone.reminded).toEqual([]);
    await tap('Time of the nudge, 8:30 am');
    await type('Hour', '11');
    await choose('radio', 'pm');
    await tap('Save');
    await moveTo(phone, '2026-12-24T23:59');
    expect(phone.reminded).toEqual([
      `2026-12-24 23:30:00 ${NUDGE} 1 workout day. Finish one exercise today to keep it going.`,
    ]);
  });

  test('nothing is asked on opening the app, but on setting a time', async () => {
    const phone = fakePhone({ stored: storedWith({ workouts: { '2026-12-24': null } }) });
    await openApp(phone);
    expect(phone.notificationQuestions).toBe(0);
    await setTime('10', 'am');
    expect(phone.notificationQuestions).toBe(1);
    await moveTo(phone, '2026-12-24T10:00');
    expect(phone.reminded).toEqual([`2026-12-24 10:00:00 ${WORKOUT}`]);
    await openTab('Settings');
    expect(blocked()).toBeNull();
  });

  test("when refused, says how to turn them on, asks while Android does, then opens the phone's settings", async () => {
    const phone = fakePhone({
      stored: storedWith({ workouts: { '2026-12-24': null } }),
      allowsNotifications: false,
    });
    await openApp(phone);
    await setTime('10', 'am');
    await openTab('Settings');
    expect(blocked()).toBeVisible();
    await tap('Turn on notifications');
    expect([phone.notificationQuestions, phone.notificationSettingsOpened]).toEqual([2, 0]);
    await tap('Turn on notifications');
    expect([phone.notificationQuestions, phone.notificationSettingsOpened]).toEqual([2, 1]);
    expect(blocked()).toBeVisible();

    phone.changeNotificationAccess(true);
    await passTime(phone, 1); // Coming back to the app looks again at once
    expect(blocked()).toBeNull();
    await moveTo(phone, '2026-12-24T10:00');
    expect(phone.reminded).toEqual([`2026-12-24 10:00:00 ${WORKOUT}`]);
  });

  test("doesn't complain with both turned off, and turning one on asks", async () => {
    const phone = fakePhone({ stored: storedWith({}) });
    await openApp(phone);
    await openTab('Settings');
    expect(blocked()).toBeVisible();
    await choose('switch', "At a workout's set time");
    await choose('switch', 'Evening nudge');
    expect(blocked()).toBeNull();
    expect(phone.notificationQuestions).toBe(0);
    await choose('switch', 'Evening nudge');
    expect(phone.notificationQuestions).toBe(1);
    expect(blocked()).toBeNull();
  });
});

test('an update from the version before reminders turns both on, at seven, and keeps the rest', async () => {
  const stored = {
    ...JSON.parse(planned()),
    version: 12,
    repeatingItems: [],
    usualTimes: [],
    goals: [],
    workouts: { '2026-12-24': { time: '10:00', items: [exercise(1, 1, { type: 'reps', amount: 12 })] } },
  };
  const { phone } = await open({}, { stored: JSON.stringify(stored) });
  await openTab('Settings');
  await choose('radio', 'Kilograms');
  const { workouts, repeatingItems, usualTimes, ...others } = stored;
  expect(saved(phone)).toEqual({
    ...others,
    version: 14,
    plans: [{ workouts, repeatingItems, usualTimes }],
    settings: {
      units: { distance: 'miles', weight: 'kilograms' },
      weekStart: 1,
      defaultRest: 60,
      automaticRests: true,
      streakRules: [{ from: null, rule: 'every-other-day' }],
      reminders: { workout: true, evening: true, eveningTime: '19:00' },
    },
  });
  await pressBack();
  await moveTo(phone, '2026-12-24T10:00');
  expect(phone.reminded).toEqual([`2026-12-24 10:00:00 ${WORKOUT}`]);
});
