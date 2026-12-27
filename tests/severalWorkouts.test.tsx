import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, tap, type } from './openApp';
import { add, workout } from './planning';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, shows, start } from './sessions';

const WORKOUT = "Time for your workout. It's ready when you are.";
const TODAY = 'Thursday 24 December, today';

const button = (name: string) => screen.queryByRole('button', { name });
const says = (label: string) => expect(screen.getByLabelText(label)).toBeVisible();
const choices = () => screen.queryAllByRole('radio').map((each) => each.props.accessibilityLabel);
const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));

async function open(...items: object[]) {
  const phone = fakePhone({ now: '2026-12-24T09:00', stored: planned(...items) });
  phone.changeNotificationAccess(true);
  return { phone, app: await openApp(phone) };
}

/** Adds another Workout to today, with 20 push-ups. */
async function addAnother() {
  await tap('Add another workout');
  await add('Push-ups', { 'Number of reps': '20' });
}

async function setTime(hour: string, half: 'am' | 'pm') {
  await tap('Set a time');
  await choose('radio', 'At a set time');
  await type('Hour', hour);
  await choose('radio', half);
  await tap('Save');
}

async function logPushUps(reps: string) {
  await tap('Add exercise');
  await tap('Push-ups');
  await type('Number of reps', reps);
  await tap('Save');
  await tap('Save');
}

describe('Several Workouts on a day', () => {
  test('a day with one has nothing to choose from', async () => {
    await open(PLANK);
    expect(choices()).toEqual([]);
  });

  test('each has its own list and is done on its own', async () => {
    const { phone } = await start([PUSH_UPS]);
    await passTime(phone, 13);
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');
    shows("✓ Today's workout is done, in 13 seconds.");

    await addAnother();
    expect(choices()).toEqual(['Workout 1, completed', 'Workout 2, planned']);
    expect(workout()).toEqual(['Push-ups, 20 reps, 1 set']);
    await tap('Start workout');
    await passTime(phone, 23);
    shows('20');
    await tap('Complete exercise');
    await passTime(phone, 1);
    await tap('Done');
    shows('Done for today');
    expect(button('Start workout')).toBeNull();

    // Both count, but it is one Workout Day
    says('Streak: 1 workout day');
    await openTab('Reports');
    says('Workouts done: 2');
    says('Total time: 36 seconds');
    await openTab('Calendar');
    await tap(`${TODAY}, completed, 2 workouts`);
    await choose('radio', 'Workout 1, completed');
    expect(button('Push-ups, 10 reps')).toBeVisible();
    await choose('radio', 'Workout 2, completed');
    await tap('Push-ups, 20 reps');
    await type('Number of reps', '25');
    await tap('Save');
    expect(button('Push-ups, 25 reps')).toBeVisible();
    await choose('radio', 'Workout 1, completed');
    expect(button('Push-ups, 10 reps')).toBeVisible(); // Only the other one was corrected
  });

  test('one left empty never becomes part of the day', async () => {
    await open(PLANK);
    await tap('Add another workout');
    expect(choices()).toEqual(['Workout 1, planned', 'New workout']);
    await choose('radio', 'Workout 1, planned');
    expect(choices()).toEqual([]);
    expect(workout()).toEqual(['Plank, 1 minute, 1 set']);
  });

  test('a run logged by hand leaves the planned one to be started', async () => {
    await open(PLANK);
    await openTab('Calendar');
    await tap(`${TODAY}, planned`);
    await tap('Add another workout');
    await tap('Log by hand');
    await logPushUps('30');
    shows('Completed');
    await tap('Back');
    await openTab('Today');
    expect(choices()).toEqual(['Workout 1, planned', 'Workout 2, completed']);
    await tap('Start workout');
    isDoing('Get ready');
  });

  test('on a day that is over, another can be logged and deleted again', async () => {
    const { phone } = await open(PLANK);
    await moveTo(phone, '2026-12-25T09:00');
    await openTab('Calendar');
    await tap('Thursday 24 December, missed');
    expect(button('Log another workout')).toBeNull(); // First the one that was planned
    await tap('Log by hand');
    await tap('Save');
    await tap('Log another workout');
    await logPushUps('30');
    expect(choices()).toEqual(['Workout 1, completed', 'Workout 2, completed']);
    await choose('radio', 'Workout 2, completed');
    await tap('Edit session');
    await tap('Delete session');
    await tap('Delete');
    expect(choices()).toEqual([]);
    shows('Completed');
  });

  test('each has its own time and reminder, and goes by it', async () => {
    const { phone, app } = await open(PLANK);
    await setTime('6', 'pm');
    await addAnother();
    await setTime('11', 'am');
    expect(choices()).toEqual(['11:00 am, planned', '6:00 pm, planned']);
    await app.close();
    await moveTo(phone, '2026-12-24T18:00');
    expect(phone.reminded).toEqual([`2026-12-24 11:00:00 ${WORKOUT}`, `2026-12-24 18:00:00 ${WORKOUT}`]);
  });

  test('two at the same time remind once', async () => {
    const { phone, app } = await open(PLANK);
    await setTime('6', 'pm');
    await addAnother();
    await setTime('6', 'pm');
    expect(choices()).toEqual(['Workout 1, planned', 'Workout 2, planned']);
    await app.close();
    await moveTo(phone, '2026-12-24T18:30');
    expect(phone.reminded).toEqual([`2026-12-24 18:00:00 ${WORKOUT}`]);
  });

  test('doing one leaves the reminder of the other', async () => {
    const { phone, app } = await open(PUSH_UPS);
    await setTime('11', 'am');
    await addAnother();
    await setTime('6', 'pm');
    await choose('radio', '11:00 am, planned');
    await tap('Start workout');
    await passTime(phone, 13);
    await tap('Complete exercise');
    await app.close();
    await moveTo(phone, '2026-12-24T18:00');
    expect(phone.reminded).toEqual([`2026-12-24 18:00:00 ${WORKOUT}`]);
  });

  test('an item of the second Repeats there, and deleting its Exercise clears both', async () => {
    await open(PUSH_UPS);
    await tap('Add another workout');
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Number of reps', '20');
    await choose('radio', 'Daily');
    await tap('Save');
    await openTab('Calendar');
    await tap('Friday 25 December, planned');
    expect(workout()).toEqual(['Push-ups, 20 reps, 1 set, repeats daily']);
    await tap('Back');
    await openTab('Exercises');
    await tap('Push-ups');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Calendar');
    expect(button(`${TODAY}, nothing planned`)).toBeVisible();
    expect(button('Friday 25 December, nothing planned')).toBeVisible();
  });

  test('a second one the app was closed on is carried on with', async () => {
    const { phone, app } = await open(exercise(9, 2, { type: 'time', amount: 60 }));
    await addAnother();
    await tap('Start workout');
    await passTime(phone, 13);
    await app.close();
    await openApp(phone);
    await tap('Carry on');
    isDoing('Push-ups');
    await passTime(phone, 1);
    await tap('Resume');
    await passTime(phone, 1);
    await tap('Complete exercise');
    isDoing('Workout complete');
    await passTime(phone, 1);
    await tap('Done');
    expect(choices()).toEqual(['Workout 1, planned', 'Workout 2, completed']);
  });
});
