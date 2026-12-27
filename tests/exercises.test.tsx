import { screen, within } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type } from './openApp';

const CATEGORIES = ['Chest', 'Legs', 'Arms', 'Cardio', 'Abdomen'];

/** The names listed under a Category, from top to bottom. */
function listedUnder(category: string) {
  const group = screen.queryByLabelText(category);
  if (!group) return [];
  return within(group).getAllByRole('button').map((row) => row.props.accessibilityLabel);
}

async function openLibrary(phone = fakePhone()) {
  const app = await openApp(phone);
  await openTab('Exercises');
  return { ...app, phone };
}

async function addBoxJumps() {
  await tap('New exercise');
  await type('Name', 'Box jumps');
  await type('Description', 'Jump onto a sturdy box and step down.');
  await choose('radio', 'Legs');
  await choose('checkbox', 'Reps');
  await choose('checkbox', 'Time');
  await tap('Save');
}

describe('Starter library', () => {
  test('about 25 common Exercises are listed under their Categories', async () => {
    await openLibrary();

    expect(screen.getByText('25 in your library')).toBeVisible();
    for (const category of CATEGORIES) expect(listedUnder(category)).toHaveLength(5);
    expect(listedUnder('Chest')).toContain('Push-ups');
    expect(listedUnder('Legs')).toContain('Squats');
    expect(listedUnder('Arms')).toContain('Bicep curls');
    expect(listedUnder('Cardio')).toContain('Run');
    expect(listedUnder('Abdomen')).toContain('Sit-ups');
  });

  test('someone updating from the first version gets it, and keeps what they had', async () => {
    const phone = fakePhone({ stored: '{"version":1,"welcomeDismissed":true}' });
    await openApp(phone);
    expect(screen.queryByText(/^Welcome/)).toBeNull();

    await openTab('Exercises');
    expect(screen.getByText('25 in your library')).toBeVisible();
  });
});

describe('Creating', () => {
  test('a new Exercise is listed under its Category in name order, and is still there after reopening', async () => {
    const { close, phone } = await openLibrary();
    await addBoxJumps();

    const legs = ['Box jumps', 'Calf raises', 'Glute bridges', 'Lunges', 'Squats', 'Wall sit'];
    expect(screen.getByText('26 in your library')).toBeVisible();
    expect(listedUnder('Legs')).toEqual(legs);

    await close();
    await openLibrary(phone);
    expect(listedUnder('Legs')).toEqual(legs);

    await tap('Box jumps');
    expect(screen.getByLabelText('Name')).toHaveDisplayValue('Box jumps');
    expect(screen.getByLabelText('Description')).toHaveDisplayValue('Jump onto a sturdy box and step down.');
    expect(screen.getByRole('radio', { name: 'Legs' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Reps' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Time' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Distance' })).not.toBeChecked();
  });

  test('only one Category can be chosen', async () => {
    await openLibrary();
    await tap('New exercise');
    await choose('radio', 'Legs');
    await choose('radio', 'Arms');
    expect(screen.getByRole('radio', { name: 'Legs' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Arms' })).toBeChecked();
  });

  test('saving says what is missing until nothing is', async () => {
    await openLibrary();
    await tap('New exercise');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'To save, add a name, a category and a way to track it.',
    );

    await type('Name', '   '); // Only spaces is still no name
    await choose('checkbox', 'Reps');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add a name and a category.');

    await type('Name', 'Burpees');
    await tap('Save');
    expect(screen.getByRole('alert')).toHaveTextContent('To save, add a category.');

    await choose('radio', 'Cardio');
    expect(screen.queryByRole('alert')).toBeNull();
    await tap('Save');
    expect(listedUnder('Cardio')).toContain('Burpees');
  });

  test.each([
    ['Cancel', () => tap('Cancel')],
    ["the phone's Back button", pressBack],
  ])('%s leaves the library as it was', async (_, leave) => {
    await openLibrary();
    await tap('New exercise');
    await type('Name', 'Burpees');
    await leave();
    expect(screen.getByText('25 in your library')).toBeVisible();
  });
});

describe('Editing', () => {
  test('a starter Exercise can be changed, and stays changed after reopening', async () => {
    const { close, phone } = await openLibrary();
    await tap('Push-ups');
    await type('Name', 'Press-ups');
    await choose('radio', 'Arms');
    await choose('checkbox', 'Time'); // Was on, so this turns it off
    await tap('Save');

    await close();
    await openLibrary(phone);
    expect(screen.getByText('25 in your library')).toBeVisible();
    expect(listedUnder('Chest')).not.toContain('Push-ups');
    expect(listedUnder('Arms')).toContain('Press-ups');
    await tap('Press-ups');
    expect(screen.getByRole('checkbox', { name: 'Reps' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Time' })).not.toBeChecked();
  });
});

describe('Deleting', () => {
  async function deleteExercise(name: string) {
    await tap(name);
    await tap('Delete exercise');
    await tap('Delete');
  }

  test('it asks first, and can be called off', async () => {
    await openLibrary();
    await tap('Squats');
    await tap('Delete exercise');
    expect(screen.getByRole('alert')).toHaveTextContent("Delete Squats? You can't undo this.");
    await tap('Keep it');
    await tap('Cancel');
    expect(listedUnder('Legs')).toContain('Squats');
  });

  test("deleted starter Exercises don't come back after reopening", async () => {
    const { close, phone } = await openLibrary();
    await deleteExercise('Squats');
    await deleteExercise('Run');
    expect(screen.getByText('23 in your library')).toBeVisible();

    await close();
    await openLibrary(phone);
    expect(screen.getByText('23 in your library')).toBeVisible();
    expect(listedUnder('Legs')).not.toContain('Squats');
    expect(listedUnder('Cardio')).not.toContain('Run');
  });

  test('an Exercise the user made can be deleted', async () => {
    await openLibrary();
    await addBoxJumps();
    await deleteExercise('Box jumps');
    expect(screen.getByText('25 in your library')).toBeVisible();
    expect(listedUnder('Legs')).not.toContain('Box jumps');
  });

  test('a Category with nothing in it is not shown', async () => {
    await openLibrary();
    for (const name of listedUnder('Arms')) await deleteExercise(name);
    expect(screen.queryByLabelText('Arms')).toBeNull();
    expect(screen.getByText('20 in your library')).toBeVisible();
  });
});
