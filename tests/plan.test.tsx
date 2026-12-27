import { act, screen, within } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { choose, doAction, drag, openApp, openTab, tap, type } from './openApp';

type Element = ReturnType<typeof screen.getByText>;

/** What the Workout says, from top to bottom of the screen. Screen readers must meet it in that order too. */
function workout() {
  const rows = within(screen.getByLabelText('Workout'))
    .getAllByRole('button')
    .filter((row) => topOf(row) !== null);
  const spoken = rows.map((row) => row.props.accessibilityLabel);
  const seen = [...rows].sort((a, b) => topOf(a)! - topOf(b)!).map((row) => row.props.accessibilityLabel);
  expect(spoken).toEqual(seen);
  return seen;
}

function topOf(element: Element): number | null {
  for (let each: Element | null = element; each; each = each.parent) {
    const transform = each.props.jestAnimatedStyle?.value.transform;
    if (transform) return transform[0].translateY;
    if (each.props.accessibilityLabel === 'Workout') return null;
  }
  return null;
}

/** Drags one row to where another is now. */
async function dragOnto(row: string, other: string) {
  const [from, to] = [row, other].map((name) => topOf(screen.getByRole('button', { name }))!);
  await drag(row, to - from);
}

/** Adds an Exercise from Today. The amounts are the names and contents of the fields. */
async function add(exercise: string, amounts: Record<string, string>, trackingType?: string) {
  await tap('Add exercise');
  await tap(exercise);
  if (trackingType) await choose('radio', trackingType);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  await tap('Save');
}

/** Push-ups, Squats and Sit-ups with a Rest between each, in that order. */
async function planThree() {
  await add('Push-ups', { 'Number of reps': '10' });
  await add('Squats', { 'Number of reps': '15' });
  await add('Sit-ups', { 'Number of reps': '20' });
}

const PUSH_UPS = 'Push-ups, 10 reps, 1 set';
const SQUATS = 'Squats, 15 reps, 1 set';
const SIT_UPS = 'Sit-ups, 20 reps, 1 set';

/** An item as the app stores it. In the starter library, 1 is Push-ups, 6 is Squats and 16 is Run. */
const stored = (id: number, exerciseId: number, target = {}) => ({
  id,
  kind: 'exercise',
  exerciseId,
  target: { type: 'reps', amount: 10, sets: 1, weight: null, ...target },
  restBetweenSets: 60,
});

describe('Nothing planned', () => {
  test('Today says so kindly, and offers to add an Exercise', async () => {
    await openApp(fakePhone());
    expect(screen.getByText('Nothing planned today')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Start workout' })).toBeNull();

    await add('Push-ups', { 'Number of reps': '10' });

    expect(screen.queryByText('Nothing planned today')).toBeNull();
    expect(workout()).toEqual([PUSH_UPS]);
  });
});

describe('Adding an Exercise', () => {
  test.each([
    ['Push-ups', 'Reps', { 'Number of reps': '10' }, 'Push-ups, 10 reps, 1 set', ['10', 'reps']],
    ['Push-ups', 'Time', { Minutes: '5' }, 'Push-ups, 5 minutes, 1 set', ['5', 'min']],
    ['Push-ups', 'Time', { Seconds: '45' }, 'Push-ups, 45 seconds, 1 set', ['45', 'sec']],
    ['Push-ups', 'Time', { Seconds: '90' }, 'Push-ups, 1 minute 30 seconds, 1 set', ['1:30', 'min']],
    ['Run', 'Distance', { Miles: '1' }, 'Run, 1 mile, 1 set', ['1', 'mile']],
    ['Run', 'Distance', { Miles: '3.15' }, 'Run, 3.15 miles, 1 set', ['3.15', 'miles']],
  ])('%s by %s: %j', async (exercise, trackingType, amounts, label, circle) => {
    await openApp(fakePhone());
    await add(exercise, amounts, trackingType);
    expect(workout()).toEqual([label]);
    for (const text of circle) expect(screen.getByText(text)).toBeVisible();
  });

  test('with Sets and a weight, and it is all still there after reopening', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await add('Bicep curls', { 'Number of reps': '12', Sets: '3', 'Weight in pounds': '17.5' });
    await close();
    await openApp(phone);

    expect(workout()).toEqual(['Bicep curls, 12 reps, 3 sets, 17.5 pounds']);
    expect(screen.getByText('3 sets, 17.5 lb')).toBeVisible();

    await tap('Bicep curls, 12 reps, 3 sets, 17.5 pounds');
    expect(screen.getByLabelText('Number of reps')).toHaveDisplayValue('12');
    expect(screen.getByLabelText('Sets')).toHaveDisplayValue('3');
    expect(screen.getByLabelText('Weight in pounds')).toHaveDisplayValue('17.5');
  });

  test('a decimal comma works, and anything that is not a number is left out', async () => {
    await openApp(fakePhone());
    await add('Run', { Miles: '2,5 miles' }, 'Distance');
    expect(workout()).toEqual(['Run, 2.5 miles, 1 set']);
  });

  test('saving says what is missing until nothing is', async () => {
    await openApp(fakePhone());
    await tap('Add exercise');
    await tap('Push-ups');
    await type('Sets', '0');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add the reps and the number of sets.');

    await choose('radio', 'Time');
    await type('Sets', '2');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add a time.');
    await type('Minutes', '1');
    expect(screen.queryByRole('alert')).toBeNull();
    await tap('Save');
    expect(workout()).toEqual(['Push-ups, 1 minute, 2 sets']);
  });

  test('an Exercise can be made on the way', async () => {
    await openApp(fakePhone());
    await tap('Add exercise');
    await tap('New exercise');
    await type('Name', 'Box jumps');
    await choose('radio', 'Legs');
    await choose('checkbox', 'Reps');
    await tap('Save');
    await tap('Box jumps');
    await type('Number of reps', '8');
    await tap('Save');
    expect(workout()).toEqual(['Box jumps, 8 reps, 1 set']);
  });

  test("it is planned for that day only, and isn't there the next", async () => {
    const phone = fakePhone({ now: '2026-12-31T23:59:59' });
    await openApp(phone);
    await add('Push-ups', { 'Number of reps': '10' });
    await act(async () => phone.moveClockTo('2027-01-01T00:00:00'));
    expect(screen.getByText('Nothing planned today')).toBeVisible();
  });
});

describe('Rests', () => {
  test('one of 60 seconds is added between Exercises, but not before the first or after the last', async () => {
    await openApp(fakePhone());
    await planThree();
    expect(workout()).toEqual([
      PUSH_UPS,
      'Rest for 60 seconds, after Push-ups',
      SQUATS,
      'Rest for 60 seconds, after Squats',
      SIT_UPS,
    ]);
  });

  test('one can be changed, deleted and added again', async () => {
    await openApp(fakePhone());
    await planThree();

    await tap('Rest for 60 seconds, after Squats');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('60');
    await type('Rest in seconds', '0');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add how long to rest.');
    await type('Rest in seconds', '90');
    await tap('Save');
    expect(workout()).toEqual([
      PUSH_UPS,
      'Rest for 60 seconds, after Push-ups',
      SQUATS,
      'Rest for 90 seconds, after Squats',
      SIT_UPS,
    ]);

    await tap('Rest for 60 seconds, after Push-ups');
    await tap('Delete rest');
    expect(workout()).toEqual([
      PUSH_UPS,
      'Add rest after Push-ups',
      SQUATS,
      'Rest for 90 seconds, after Squats',
      SIT_UPS,
    ]);

    await tap('Add rest after Push-ups');
    expect(workout()[1]).toBe('Rest for 60 seconds, after Push-ups');
  });

  test('one can be dragged to where there is none', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap('Rest for 60 seconds, after Squats');
    await tap('Delete rest');

    await dragOnto('Rest for 60 seconds, after Push-ups', 'Add rest after Squats');

    expect(workout()).toEqual([
      PUSH_UPS,
      'Add rest after Push-ups',
      SQUATS,
      'Rest for 60 seconds, after Squats',
      SIT_UPS,
    ]);
  });

  test('one moved onto another trades places with it', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap('Rest for 60 seconds, after Squats');
    await type('Rest in seconds', '90');
    await tap('Save');

    await doAction('Rest for 90 seconds, after Squats', 'moveUp');

    expect(workout()).toEqual([
      PUSH_UPS,
      'Rest for 90 seconds, after Push-ups',
      SQUATS,
      'Rest for 60 seconds, after Squats',
      SIT_UPS,
    ]);
  });

  test('the one between Sets starts at 60 seconds and can be changed for an item', async () => {
    await openApp(fakePhone());
    await tap('Add exercise');
    await tap('Bench press');
    await type('Number of reps', '10');
    expect(screen.queryByLabelText('Rest in seconds')).toBeNull(); // Only one Set
    await type('Sets', '3');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('60');
    await type('Rest in seconds', '150');
    await tap('Save');

    // 30 reps at 3 seconds, and 2 Rests of 150 seconds, is 390 seconds
    expect(screen.getByText('Any time, about 7 minutes')).toBeVisible();
    await tap('Bench press, 10 reps, 3 sets');
    expect(screen.getByLabelText('Rest in seconds')).toHaveDisplayValue('150');
  });
});

describe('Reordering', () => {
  const restsStay = (first: string, second: string, third: string) => [
    first,
    expect.stringMatching(/^Rest for 90 seconds/),
    second,
    expect.stringMatching(/^Rest for 60 seconds/),
    third,
  ];

  async function openWithThree() {
    const phone = fakePhone();
    const app = await openApp(phone);
    await planThree();
    await tap('Rest for 60 seconds, after Push-ups');
    await type('Rest in seconds', '90');
    await tap('Save');
    return { phone, ...app };
  }

  test.each([
    ['down one place', PUSH_UPS, SQUATS, [SQUATS, PUSH_UPS, SIT_UPS]],
    ['to the end', PUSH_UPS, SIT_UPS, [SQUATS, SIT_UPS, PUSH_UPS]],
    ['up to the start', SIT_UPS, PUSH_UPS, [SIT_UPS, PUSH_UPS, SQUATS]],
  ])('dragging an Exercise %s keeps the Rests between them', async (_, row, onto, order) => {
    const { close, phone } = await openWithThree();
    await dragOnto(row, onto);
    expect(workout()).toEqual(restsStay(order[0], order[1], order[2]));

    await close();
    await openApp(phone);
    expect(workout()).toEqual(restsStay(order[0], order[1], order[2]));
  });

  test('dragging far beyond the end stops at the end, and a small slip changes nothing', async () => {
    await openWithThree();
    await drag(PUSH_UPS, 20);
    expect(workout()).toEqual(restsStay(PUSH_UPS, SQUATS, SIT_UPS));
    await drag(PUSH_UPS, 5000);
    expect(workout()).toEqual(restsStay(SQUATS, SIT_UPS, PUSH_UPS));
  });

  test('a screen reader can move an Exercise up and down, where there is room', async () => {
    await openWithThree();
    const offered = (name: string) =>
      screen.getByRole('button', { name }).props.accessibilityActions.map((action: { label: string }) => action.label);
    expect(offered(PUSH_UPS)).toEqual(['Move down']);
    expect(offered(SQUATS)).toEqual(['Move up', 'Move down']);
    expect(offered(SIT_UPS)).toEqual(['Move up']);

    await doAction(PUSH_UPS, 'moveDown');
    expect(workout()).toEqual(restsStay(SQUATS, PUSH_UPS, SIT_UPS));
    await doAction(SIT_UPS, 'moveUp');
    expect(workout()).toEqual(restsStay(SQUATS, SIT_UPS, PUSH_UPS));
  });

  test('rows slide into place unless the phone asks for reduced motion', async () => {
    const phone = fakePhone({ reducedMotion: false });
    await openApp(phone);
    await planThree();
    await doAction(PUSH_UPS, 'moveDown');
    const squats = screen.getByRole('button', { name: SQUATS });
    expect(topOf(squats)).toBeGreaterThan(64); // Still nearer to where it was
    await act(async () => void jest.advanceTimersByTime(1000));
    expect(topOf(squats)).toBe(0);
  });
});

describe('Changing an item', () => {
  test('its Target can be edited', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap(SQUATS);
    await choose('radio', 'Time');
    await type('Minutes', '2');
    await type('Sets', '4');
    await tap('Save');
    expect(workout()[2]).toBe('Squats, 2 minutes, 4 sets');
    expect(workout()).toHaveLength(5);
  });

  test('an amount shown roughly is kept exactly unless it is retyped', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await tap('Got it');
    const saved = JSON.parse(phone.storage.read()!);
    saved.workouts['2026-12-24'] = { time: null, items: [stored(1, 16, { type: 'distance', amount: 5000 })] };
    phone.storage.write(JSON.stringify(saved));
    await close();
    await openApp(phone);

    await tap('Run, 3.11 miles, 1 set');
    await type('Sets', '2');
    await tap('Save');
    expect(workout()).toEqual(['Run, 3.11 miles, 2 sets']);
    expect(JSON.parse(phone.storage.read()!).workouts['2026-12-24'].items[0].target.amount).toBe(5000);
  });

  test('cancelling changes nothing', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap(SQUATS);
    await type('Number of reps', '99');
    await tap('Cancel');
    expect(workout()[2]).toBe(SQUATS);
  });

  test('removing one never leaves a Rest at either end or two together', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap('Rest for 60 seconds, after Squats');
    await type('Rest in seconds', '90');
    await tap('Save');

    await tap(SQUATS);
    await tap('Remove from workout');
    expect(workout()).toEqual([PUSH_UPS, 'Rest for 60 seconds, after Push-ups', SIT_UPS]);

    await tap(PUSH_UPS);
    await tap('Remove from workout');
    expect(workout()).toEqual([SIT_UPS]);

    await tap(SIT_UPS);
    await tap('Remove from workout');
    expect(screen.getByText('Nothing planned today')).toBeVisible();
  });

  test('an item keeps its way of tracking after the Exercise loses it', async () => {
    await openApp(fakePhone());
    await add('Run', { Miles: '3' }, 'Distance');
    await openTab('Exercises');
    await tap('Run');
    await type('Name', 'Jog');
    await choose('checkbox', 'Distance'); // Was on, so this turns it off
    await tap('Save');
    await openTab('Today');

    await tap('Jog, 3 miles, 1 set');
    expect(screen.getByRole('radio', { name: 'Distance' })).toBeChecked();
    await type('Sets', '2');
    await tap('Save');
    expect(workout()).toEqual(['Jog, 3 miles, 2 sets']);
  });
});

describe('Time and duration', () => {
  test('a Workout is Any Time until it is given a set time, and can go back', async () => {
    const phone = fakePhone();
    const { close } = await openApp(phone);
    await add('Plank', { Minutes: '2' });
    expect(screen.getByText('Any time, about 2 minutes')).toBeVisible();

    await tap('Set a time');
    await choose('radio', 'At a set time');
    await type('Hour', '7');
    await type('Minute', '5');
    await choose('radio', 'pm');
    await tap('Save');
    await close();
    await openApp(phone);
    expect(screen.getByText('7:05 pm, about 2 minutes')).toBeVisible();

    await tap('Change time');
    expect(screen.getByLabelText('Hour')).toHaveDisplayValue('7');
    expect(screen.getByLabelText('Minute')).toHaveDisplayValue('05');
    expect(screen.getByRole('radio', { name: 'pm' })).toBeChecked();
    await choose('radio', 'Any time');
    await tap('Save');
    expect(screen.getByText('Any time, about 2 minutes')).toBeVisible();
  });

  test.each([
    ['12', '', 'am', '12:00 am, about 1 minute'],
    ['12', '30', 'pm', '12:30 pm, about 1 minute'],
  ])('%s:%s %s is shown as "%s"', async (hour, minute, half, shown) => {
    await openApp(fakePhone());
    await add('Plank', { Minutes: '1' });
    await tap('Set a time');
    await choose('radio', 'At a set time');
    await type('Hour', hour);
    if (minute) await type('Minute', minute);
    await choose('radio', half);
    await tap('Save');
    expect(screen.getByText(shown)).toBeVisible();
  });

  test('a time that does not exist is explained', async () => {
    await openApp(fakePhone());
    await add('Plank', { Minutes: '1' });
    await tap('Set a time');
    await choose('radio', 'At a set time');
    await type('Hour', '13');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'To save, add an hour from 1 to 12 and minutes from 0 to 59.',
    );
  });

  test('the estimated duration follows every edit', async () => {
    await openApp(fakePhone());
    await add('Push-ups', { 'Number of reps': '20', Sets: '3' }); // 60 reps at 3 seconds, and 2 Rests: 5 minutes
    expect(screen.getByText('Any time, about 5 minutes')).toBeVisible();
    await add('Run', { Miles: '1' }, 'Distance'); // A Rest, and 12 minutes a mile
    expect(screen.getByText('Any time, about 18 minutes')).toBeVisible();
    await tap('Rest for 60 seconds, after Push-ups');
    await type('Rest in seconds', '240');
    await tap('Save');
    expect(screen.getByText('Any time, about 21 minutes')).toBeVisible();
    await add('Cycle', { Minutes: '45' }, 'Time'); // And a Rest
    expect(screen.getByText('Any time, about 1 hour 7 minutes')).toBeVisible();
    await tap('Run, 1 mile, 1 set');
    await tap('Remove from workout');
    expect(screen.getByText('Any time, about 54 minutes')).toBeVisible();
  });
});

describe('Deleting an Exercise from the library', () => {
  async function deleteSquats() {
    await openTab('Exercises');
    await tap('Squats');
    await tap('Delete exercise');
    await tap('Delete');
    await openTab('Today');
  }

  test("takes it out of today's Workout, along with the Rest it no longer needs", async () => {
    await openApp(fakePhone());
    await planThree();
    await deleteSquats();
    expect(workout()).toEqual([PUSH_UPS, 'Rest for 60 seconds, after Push-ups', SIT_UPS]);
  });

  test('takes it out of later days, and leaves days gone by as they were', async () => {
    const phone = fakePhone({ now: '2026-12-23T09:00' });
    const { close } = await openApp(phone);
    await add('Squats', { 'Number of reps': '15' });
    // Planning ahead has no screen yet, so tomorrow's plan is written the way the app stores it
    const saved = JSON.parse(phone.storage.read()!);
    saved.workouts['2026-12-25'] = { time: null, items: [stored(50, 6), stored(51, 1)] };
    saved.workouts['2026-12-24'] = { time: null, items: [stored(52, 6)] };
    phone.storage.write(JSON.stringify(saved));
    await close();

    phone.moveClockTo('2026-12-24T09:00');
    const reopened = await openApp(phone);
    expect(workout()).toEqual(['Squats, 10 reps, 1 set']);
    await deleteSquats();
    expect(screen.getByText('Nothing planned today')).toBeVisible();
    await act(async () => phone.moveClockTo('2026-12-25T09:00'));
    expect(workout()).toEqual(['Push-ups, 10 reps, 1 set']);
    await reopened.close();

    phone.moveClockTo('2026-12-23T09:00'); // Going back is the only way to see a past day so far
    await openApp(phone);
    expect(workout()).toEqual(['Squats, 15 reps, 1 set']);
  });
});

describe('Start workout', () => {
  test('stays below the list, and says plainly that it is not ready', async () => {
    await openApp(fakePhone());
    await planThree();
    await tap('Start workout');
    expect(screen.getByRole('alert')).toHaveTextContent(/Guided workouts aren't ready yet/);
  });
});

describe('Updating the app', () => {
  test('someone with a library from the version before planning keeps it, and can plan', async () => {
    const library = JSON.stringify({
      version: 2,
      welcomeDismissed: true,
      exercises: [{ id: 26, name: 'Burpees', description: '', category: 'Cardio', trackingTypes: ['reps'] }],
      nextExerciseId: 27,
    });
    await openApp(fakePhone({ stored: library }));
    expect(screen.queryByText(/^Welcome/)).toBeNull();
    expect(screen.getByText('Nothing planned today')).toBeVisible();
    await add('Burpees', { 'Number of reps': '10' });
    expect(workout()).toEqual(['Burpees, 10 reps, 1 set']);
  });
});
