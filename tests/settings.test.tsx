import { screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, tap, type } from './openApp';
import { add, workout } from './planning';

/** Chooses in Settings, then goes back to Today. */
async function setTo(...choices: string[]) {
  await openTab('Settings');
  for (const choice of choices) await choose('radio', choice);
  await openTab('Today');
}

const storedWorkouts = (phone: FakePhone) => JSON.parse(phone.storage.read()!).plans[0].workouts;

describe('Units', () => {
  test('are miles and pounds until changed, and stay changed after reopening', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Miles' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pounds' })).toBeChecked();

    await choose('radio', 'Kilometres');
    await choose('radio', 'Kilograms');
    await close();
    await openApp(phone);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Kilometres' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Miles' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Kilograms' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Pounds' })).not.toBeChecked();
  });

  test('change what is already planned, seen and spoken, but not how long it takes', async () => {
    await openApp(fakePhone());
    await add('Run', { Miles: '1', 'Weight in pounds': '10' }, 'Distance');
    expect(workout()).toEqual(['Run, 1 mile, 1 set, 10 pounds']);
    expect(screen.getByText('Any time, about 12 minutes')).toBeVisible();

    await setTo('Kilometres', 'Kilograms');
    // 1.609344 km and 4.5359237 kg
    expect(workout()).toEqual(['Run, 1.61 kilometres, 1 set, 4.54 kilograms']);
    expect(screen.getByText('1.61')).toBeVisible();
    expect(screen.getByText('km')).toBeVisible();
    expect(screen.getByText('1 set, 4.54 kg')).toBeVisible();
    expect(screen.getByText('Any time, about 12 minutes')).toBeVisible();
  });

  test('distance and weight are chosen apart from each other', async () => {
    await openApp(fakePhone());
    await setTo('Kilometres');
    await add('Run', { Kilometres: '1', 'Weight in pounds': '1' }, 'Distance');
    expect(workout()).toEqual(['Run, 1 kilometre, 1 set, 1 pound']);

    await setTo('Miles', 'Kilograms');
    await add('Bicep curls', { 'Number of reps': '8', 'Weight in kilograms': '1' });
    expect(workout()[0]).toBe('Run, 0.62 miles, 1 set, 0.45 kilograms');
    expect(workout()[2]).toBe('Bicep curls, 8 reps, 1 set, 1 kilogram');
  });

  test('are what is typed, and typed amounts come back unchanged', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await setTo('Kilometres', 'Kilograms');
    await add('Run', { Kilometres: '5.35', 'Weight in kilograms': '2.5' }, 'Distance');
    await close();
    await openApp(phone);

    expect(workout()).toEqual(['Run, 5.35 kilometres, 1 set, 2.5 kilograms']);
    await tap('Run, 5.35 kilometres, 1 set, 2.5 kilograms');
    expect(screen.getByLabelText('Kilometres')).toHaveDisplayValue('5.35');
    expect(screen.getByLabelText('Weight in kilograms')).toHaveDisplayValue('2.5');
    expect(screen.queryByLabelText('Miles')).toBeNull();
    expect(screen.queryByLabelText('Weight in pounds')).toBeNull();
  });

  test('switched back and forth leave every amount exactly as it was', async () => {
    const phone = fakePhone();
    await openApp(phone);
    await add('Run', { Miles: '3.15', 'Weight in pounds': '17.5' }, 'Distance');
    await add('Plank', { Seconds: '45', Sets: '3' });
    await add('Squats', { 'Number of reps': '12' });
    const before = storedWorkouts(phone);

    await setTo('Kilometres', 'Kilograms');
    expect(storedWorkouts(phone)).toEqual(before);

    // Saving an item without retyping its amounts doesn't round them either
    await tap('Run, 5.07 kilometres, 1 set, 7.94 kilograms');
    await tap('Save');
    await setTo('Miles', 'Pounds');
    await setTo('Kilometres', 'Kilograms');
    await setTo('Miles', 'Pounds');
    expect(storedWorkouts(phone)).toEqual(before);
    expect(workout()[0]).toBe('Run, 3.15 miles, 1 set, 17.5 pounds');
  });
});

describe('First day of the week', () => {
  test('is Monday until changed, and stays changed after reopening', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Monday' })).toBeChecked();

    await choose('radio', 'Sunday');
    await close();
    await openApp(phone);
    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Sunday' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Monday' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Saturday' })).not.toBeChecked();
  });
});

describe('Rests', () => {
  const automaticRests = () => screen.getByRole('switch', { name: 'Add rests automatically' });

  async function setRestLength(seconds: string) {
    await openTab('Settings');
    await tap('Rest length, 60 seconds');
    await type('Rest in seconds', seconds);
    await tap('Save');
    await openTab('Today');
  }

  test('a new length is used for every new Rest, and leaves planned ones alone', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await add('Push-ups', { 'Number of reps': '10', Sets: '3' });
    await add('Squats', { 'Number of reps': '10' });
    await setRestLength('90');
    await close();
    await openApp(phone);

    await add('Sit-ups', { 'Number of reps': '10' });
    expect(workout()).toEqual([
      'Push-ups, 10 reps, 3 sets',
      'Rest for 60 seconds, after Push-ups',
      'Squats, 10 reps, 1 set',
      'Rest for 90 seconds, after Squats',
      'Sit-ups, 10 reps, 1 set',
    ]);

    await tap('Rest for 60 seconds, after Push-ups');
    await tap('Delete rest');
    await tap('Add rest after Push-ups');
    expect(workout()[1]).toBe('Rest for 90 seconds, after Push-ups');

    await tap('Push-ups, 10 reps, 3 sets');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('60');
    await tap('Cancel');
    await tap('Squats, 10 reps, 1 set'); // Had no use for a Rest between Sets until now
    await type('Sets', '2');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('90');
  });

  test('the length cannot be nothing, and cancelling keeps it', async () => {
    await openApp(fakePhone());
    await openTab('Settings');
    await tap('Rest length, 60 seconds');
    await type('Rest in seconds', '0');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add how long to rest.');
    await type('Rest in seconds', '45');
    await tap('Cancel');
    expect(screen.getByRole('button', { name: 'Rest length, 60 seconds' })).toBeVisible();
  });

  test('automatic ones can be turned off and on again', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await openTab('Settings');
    expect(automaticRests()).toBeChecked();
    await choose('switch', 'Add rests automatically');
    await close();
    await openApp(phone);
    await openTab('Settings');
    expect(automaticRests()).not.toBeChecked();

    await openTab('Today');
    await add('Push-ups', { 'Number of reps': '10' });
    await add('Squats', { 'Number of reps': '10' });
    expect(workout()).toEqual(['Push-ups, 10 reps, 1 set', 'Add rest after Push-ups', 'Squats, 10 reps, 1 set']);

    // One can still be added by hand, and Sets still have one between them
    await tap('Add rest after Push-ups');
    expect(workout()[1]).toBe('Rest for 60 seconds, after Push-ups');
    await tap('Squats, 10 reps, 1 set');
    await type('Sets', '2');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('60');
    await tap('Cancel');

    await openTab('Settings');
    await choose('switch', 'Add rests automatically');
    await openTab('Today');
    await add('Sit-ups', { 'Number of reps': '10' });
    expect(workout()[3]).toBe('Rest for 60 seconds, after Squats');
  });
});

describe('Updating the app', () => {
  test('someone with a plan from the version before Settings keeps it, and starts with the defaults', async () => {
    const stored = JSON.stringify({
      version: 3,
      welcomeDismissed: true,
      exercises: [{ id: 16, name: 'Run', description: '', category: 'Cardio', trackingTypes: ['distance'] }],
      nextExerciseId: 26,
      deletedExercises: [],
      workouts: {
        '2026-12-24': {
          time: '07:30',
          items: [
            {
              id: 1,
              kind: 'exercise',
              exerciseId: 16,
              target: { type: 'distance', amount: 5000, sets: 1, weight: null },
              restBetweenSets: 60,
            },
          ],
        },
      },
      nextItemId: 3,
    });
    await openApp(fakePhone({ now: '2026-12-24T06:00', stored }));
    expect(screen.queryByText(/^Welcome/)).toBeNull();
    expect(workout()).toEqual(['Run, 3.11 miles, 1 set']);
    expect(screen.getByText(/^7:30 am/)).toBeVisible();

    await setTo('Kilometres');
    expect(workout()).toEqual(['Run, 5 kilometres, 1 set']);

    await openTab('Settings');
    expect(screen.getByRole('radio', { name: 'Pounds' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Monday' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Add rests automatically' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Rest length, 60 seconds' })).toBeVisible();
  });
});
