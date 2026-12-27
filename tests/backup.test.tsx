import { act, screen } from '@testing-library/react-native';
import { crc32 } from 'node:zlib';

import type { SavedFile } from '../src/phone/Phone';
import { fakePhone, type FakePhone } from './fakePhone';
import { choose, openApp, openTab, pressBack, tap, type } from './openApp';
import { add, workout } from './planning';
import { exercise, isDoing, passTime, planned, PLANK, PUSH_UPS, rest, RUN, saved, shows, start } from './sessions';

const NAME = 'Exerciser backup 2026-12-24.json';
const UNCHANGED = 'Nothing in the app has been changed.';
type Options = Parameters<typeof fakePhone>[0];

const moveTo = (phone: FakePhone, time: string) => act(async () => phone.moveClockTo(time));

/** Saves a backup from Settings, and gives what is in the file. */
async function backUp(phone: FakePhone, name = NAME) {
  await openTab('Settings');
  await tap('Save a backup');
  shows("✓ Saved, and checked that it's complete.");
  return phone.files[name];
}

/** Goes to where a backup is restored, and chooses this file. */
async function pick(phone: FakePhone, file: Parameters<FakePhone['whenOpening']>[0]) {
  phone.whenOpening(file);
  await openTab('Settings');
  await tap('Restore a backup');
  await tap('Choose a backup');
}

/** Restores a file onto a phone that has never had the app. */
async function restoreOnNewPhone(file: string, options: Options = {}) {
  const phone = fakePhone({ now: '2026-12-24T12:00', ...options });
  const app = await openApp(phone);
  await pick(phone, file);
  await tap('Replace everything');
  return { phone, app };
}

/** A backup as the app writes one, with any data in it. The checksum is worked out by another program. */
function backupWith(data: object, changes: object = {}) {
  const checksum = crc32(Buffer.from(JSON.stringify(data), 'utf16le'));
  return JSON.stringify({ exerciserBackup: 1, madeOn: '2026-12-20', madeAt: '18:30', checksum, data, ...changes });
}

/** Everything there is to read on the screen now. */
const allText = () =>
  screen.getAllByText(/./).map((each) => each.props.children).flat(9).filter((each) => typeof each === 'string' || typeof each === 'number').join(' ');

/** What all tabs say, a few days, and one Exercise's report. */
async function everythingShown() {
  const seen: Record<string, string> = {};
  for (const tab of ['Today', 'Calendar', 'Exercises', 'Reports', 'Settings']) {
    await openTab(tab);
    seen[tab] = allText();
  }
  await openTab('Calendar');
  for (const day of ['Tuesday 22 December', 'Wednesday 23 December', 'Friday 25 December', 'Thursday 31 December']) {
    const [button] = screen.getAllByRole('button', { name: new RegExp(`^${day}`) });
    await tap(button.props.accessibilityLabel);
    seen[day] = allText();
    await pressBack();
  }
  return seen;
}

/** Uses most of the app, so that there is something of everything to lose. */
async function liveALittle() {
  const phone = fakePhone({ now: '2026-12-22T09:00' });
  const app = await openApp(phone);
  await tap('Got it');
  await openTab('Settings');
  for (const name of ['Kilometres', 'Kilograms', 'Sunday', 'Every day']) await choose('radio', name);
  await tap('Rest length, 60 seconds');
  await type('Rest in seconds', '45');
  await tap('Save');
  await openTab('Exercises');
  await tap('New exercise');
  await type('Name', 'Ring dips');
  await choose('radio', 'Arms');
  await choose('checkbox', 'Reps');
  await tap('Save');
  await openTab('Today');
  await tap('Add exercise');
  await tap('Ring dips');
  await type('Number of reps', '12');
  await type('Weight in kilograms', '7.5');
  await choose('radio', 'Daily');
  await tap('Save');
  await add('Plank', { Minutes: '1', Seconds: '0' });
  await tap('Set a time');
  await choose('radio', 'At a set time');
  await type('Hour', '7');
  await type('Minute', '30');
  await choose('radio', 'pm');
  await choose('radio', 'This and all future days');
  await tap('Save');
  await setGoal('Ring dips', 'Week', '10');
  await setGoal('Ring dips', 'Month', '30');
  await openTab('Today');
  for (const day of ['2026-12-23T10:00', '2026-12-24T10:00']) {
    await doRingDips(phone);
    await moveTo(phone, day);
  }
  return { phone, app };
}

async function setGoal(name: string, every: 'Week' | 'Month', reps: string) {
  await openTab('Exercises');
  await tap(name);
  await tap('Goals and progress');
  await tap('Set a goal');
  await choose('radio', every);
  await type('Number of reps', reps);
  await tap('Save');
  await tap('Back');
  await tap('Cancel');
}

async function doRingDips(phone: FakePhone) {
  await tap('Start workout');
  await passTime(phone, 20);
  await tap('Complete exercise');
  if (screen.queryByRole('button', { name: 'End early' })) {
    await tap('End early');
    await type('Reason', 'Late for work');
    await tap('End workout');
  }
  await passTime(phone, 1);
  await tap('Done');
}

describe('Restoring on a new phone', () => {
  test('brings everything back as it was', async () => {
    const { phone: old, app } = await liveALittle();
    const file = await backUp(old);
    const before = await everythingShown();
    // So that this can't pass on empty screens
    expect(before.Today).toMatch(/2.*workout/);
    expect(before['Wednesday 23 December']).toContain('Ring dips');
    expect(before['Tuesday 22 December']).toContain('Late for work');
    expect(before.Reports).toContain('Reached');
    await app.close();

    const { phone } = await restoreOnNewPhone(file, { now: '2026-12-24T10:05' });
    isDoing('All restored');
    shows('Everything is as it was on Thursday 24 December 2026 at 10:00 am.');
    shows('Your reminders are set again too.');
    await tap('Go to today');
    // What was still on the old screen says how saving went
    before.Settings = before.Settings.replace("✓ Saved, and checked that it's complete. ", '');
    expect(await everythingShown()).toEqual(before);
    expect(saved(phone)).toEqual(saved(old));
    await openTab('Today');
    expect(workout()).toEqual(['Ring dips, 12 reps, 1 set, 7.5 kilograms, repeats daily']);
  }, 20_000); // Goes through every screen twice, which a busy computer can't do in the usual 5 seconds

  test('sets the reminders again, by the clock of the new phone', async () => {
    const { phone: old, app } = await liveALittle();
    const file = await backUp(old);
    await app.close();
    const { phone, app: restored } = await restoreOnNewPhone(file);
    expect(phone.notificationQuestions).toBe(1);
    await restored.close();
    phone.passTime(2 * 24 * 3600);
    expect(phone.reminded).toEqual([
      "2026-12-24 19:00:00 Keep your streak going. You're at 2 workout days. Your workout at 7:30 pm can keep it going.",
      "2026-12-24 19:30:00 Time for your workout. It's ready when you are.",
      "2026-12-25 19:30:00 Time for your workout. It's ready when you are.",
    ]);
  });

  test('says where to turn on reminders if notifications were refused, and asks nothing without reminders', async () => {
    const withTime = JSON.parse(planned(PLANK));
    withTime.workouts['2026-12-24'].time = '18:00';
    const { app } = await restoreOnNewPhone(backupWith(withTime), { allowsNotifications: false });
    shows('To get your reminders on this phone, turn on notifications in Settings.');
    await app.close();
    const { phone } = await restoreOnNewPhone(backupWith(JSON.parse(planned(PLANK))));
    expect(phone.notificationQuestions).toBe(0);
  });

  test('celebrates no goal again, but does celebrate the next one', async () => {
    const { phone: old, app } = await liveALittle();
    const file = await backUp(old);
    await app.close();
    const { phone } = await restoreOnNewPhone(file);
    await tap('Go to today');
    expect(screen.queryByText(/goal reached/i)).toBeNull();
    await tap('Start workout');
    await passTime(phone, 20);
    await tap('Complete exercise');
    // The third of 12 this month reaches 30. This week's 10 were reached long ago
    expect(screen.getAllByText(/goal reached/i)).toHaveLength(1);
  });
});

describe('Restoring over data', () => {
  const OLDER = backupWith(JSON.parse(planned(PLANK, rest(9, 30), PUSH_UPS)));

  test('shows what is in the backup and what will be gone, and changes nothing until agreed', async () => {
    const { phone, app } = await liveALittle();
    const before = phone.storage.read();
    await pick(phone, OLDER);
    isDoing('Replace?');
    shows('Made on Sunday 20 December 2026 at 6:30 pm');
    shows('No workouts done yet');
    shows('4 exercises in the library');
    shows('In the app now, and will be gone');
    shows('2 workouts done, the last on Wednesday 23 December 2026');
    shows('26 exercises in the library');
    await tap('Cancel');
    expect(phone.storage.read()).toBe(before);
    await app.close();
  });

  test('replaces all of it, wherever the other tabs were', async () => {
    const { phone } = await liveALittle();
    await openTab('Calendar');
    await tap(screen.getAllByRole('button', { name: /^Wednesday 23 December/ })[0].props.accessibilityLabel);
    await pressBack();
    await pick(phone, OLDER);
    await tap('Replace everything');
    await tap('Go to today');
    expect(workout()).toEqual(['Plank, 1 minute, 1 set', 'Rest for 30 seconds, after Plank', 'Push-ups, 10 reps, 1 set']);
    expect(Object.keys(saved(phone).sessions)).toEqual([]);
    // Later changes are made to the restored data
    await add('TRX rows', { 'Number of reps': '5' });
    expect(saved(phone).exercises).toHaveLength(4);
    expect(saved(phone).plans[0].workouts['2026-12-24'].items.map(({ id }: { id: number }) => id)).toEqual([1, 9, 2, 51, 50]);
  });

  test('what is there can be saved first', async () => {
    const { phone } = await liveALittle();
    const before = saved(phone);
    await pick(phone, OLDER);
    await tap('Save a backup of it first');
    shows("✓ Saved, and checked that it's complete.");
    await tap('Replace everything');
    await tap('Go to today');
    await pick(phone, phone.files[NAME]);
    await tap('Replace everything');
    expect(saved(phone)).toEqual(before);
  });

  test('a phone too full to store it keeps what it had', async () => {
    const phone = fakePhone();
    await openApp(phone);
    await tap('Got it');
    const before = phone.storage.read();
    await pick(phone, OLDER);
    phone.fillStorage(true);
    await tap('Replace everything');
    shows(/couldn't be stored/);
    shows(UNCHANGED);
    expect(phone.storage.read()).toBe(before);
    phone.fillStorage(false);
    await tap('Choose a backup');
    await tap('Replace everything');
    isDoing('All restored');
  });

  test('waits until a workout that is going on is over', async () => {
    const { phone } = await start([PLANK, PUSH_UPS]);
    await passTime(phone, 10);
    await pressBack();
    await pick(phone, OLDER).catch(() => {}); // There is no button to choose a file
    shows(/in the middle of a workout/);
    expect(screen.queryByRole('button', { name: 'Choose a backup' })).toBeNull();
    expect(phone.notification()).toBe('Plank 0:53');
  });
});

describe('A backup made during a workout', () => {
  async function backUpMidway() {
    const { phone, app } = await start([PUSH_UPS, PLANK]);
    await passTime(phone, 13);
    await tap('Complete exercise');
    await passTime(phone, 20);
    await pressBack();
    const file = await backUp(phone);
    await app.close();
    return file;
  }

  test("can be carried on with the same day, whatever the new phone's steady clock says", async () => {
    const file = await backUpMidway();
    const { phone } = await restoreOnNewPhone(file);
    isDoing('Carry on with your workout?');
    shows('Plank');
    await tap('Carry on');
    await passTime(phone, 500);
    await tap('Resume');
    await passTime(phone, 60);
    isDoing('Workout complete');
    expect(saved(phone).sessions['2026-12-24'][0].duration).toBeLessThanOrEqual(73); // 13 + 60, with nothing of the 500
    expect(saved(phone).sessions['2026-12-24'][0].duration).toBeGreaterThan(60);
  });

  test('is kept as ended early on a later day', async () => {
    const file = await backUpMidway();
    const phone = fakePhone({ now: '2026-12-27T12:00' });
    await openApp(phone);
    await pick(phone, file);
    shows(/A workout was still going on/);
    await tap('Replace everything');
    isDoing('All restored');
    expect(saved(phone).sessionInProgress).toBeNull();
    expect(saved(phone).sessions['2026-12-24'][0]).toMatchObject({
      endedEarly: { reason: null },
      items: [{ result: { sets: [{ reps: 10 }] } }, { result: { sets: [] } }],
    });
  });
});

describe('Saving a backup', () => {
  test('the file is named after the day, says what it is, and has the version of the data', async () => {
    const phone = fakePhone({ now: '2026-12-24T23:59', stored: planned(PLANK) });
    await openApp(phone);
    const file = JSON.parse(await backUp(phone));
    expect(file).toMatchObject({ exerciserBackup: 1, madeOn: '2026-12-24', madeAt: '23:59', data: { version: 14 } });
    expect(file.checksum).toBe(crc32(Buffer.from(JSON.stringify(file.data), 'utf16le')));
    expect(phone.storage.read()).toBe(planned(PLANK)); // Saving a backup changes nothing
  });

  test.each<[SavedFile, RegExp]>([
    ['cancelled', /^Nothing was saved/],
    ['noSpace', /^Not saved: there isn't enough space/],
    ['failed', /^Not saved: something went wrong/],
    ['unsure', /couldn't be checked, so don't rely on it/],
  ])('that ends as %s is never said to be saved', async (outcome, message) => {
    const phone = fakePhone();
    await openApp(phone);
    phone.whenSaving(outcome);
    await openTab('Settings');
    await tap('Save a backup');
    shows(message);
    expect(screen.queryByText(/✓ Saved/)).toBeNull();
    phone.whenSaving('saved');
    await tap('Save a backup');
    shows("✓ Saved, and checked that it's complete.");
  });

  test('cut off by the app being closed is told the next time, and only then', async () => {
    const phone = fakePhone({ saveWasCutOff: true });
    const app = await openApp(phone);
    await openTab('Settings');
    shows(/^Your last backup wasn't saved/);
    await app.close();
    await openApp(phone);
    await openTab('Settings');
    expect(screen.queryByText(/^Your last backup/)).toBeNull();
  });

  test('Settings says that nothing is backed up automatically', async () => {
    await openApp(fakePhone());
    await openTab('Settings');
    shows(/nothing is backed up automatically/);
  });
});

test('a backup from the first versions of the app is brought up to date', async () => {
  // Written out by hand. The number is Python's zlib.crc32 of the data in UTF-16
  const file =
    '{"exerciserBackup":1,"madeOn":"2026-12-01","madeAt":"08:05","checksum":2790917418,"data":{"version":4,"welcomeDismissed":true,"exercises":[{"id":1,"name":"Dips","description":"","category":"Arms","trackingTypes":["reps"]}],"nextExerciseId":2,"deletedExercises":[],"workouts":{"2026-12-24":{"time":null,"items":[{"id":1,"kind":"exercise","exerciseId":1,"target":{"type":"reps","amount":8,"sets":2,"weight":null},"restBetweenSets":60}]}},"nextItemId":2,"settings":{"units":{"distance":"kilometres","weight":"kilograms"},"weekStart":0,"defaultRest":60,"automaticRests":true}}}';
  await restoreOnNewPhone(file);
  shows('Everything is as it was on Tuesday 1 December 2026 at 8:05 am.');
  await tap('Go to today');
  expect(workout()).toEqual(['Dips, 8 reps, 2 sets']);
  await openTab('Settings');
  expect(screen.getByRole('radio', { name: 'Kilometres' })).toBeChecked();
});

describe("A file that can't be restored is explained, and changes nothing", () => {
  const data = () => ({ ...JSON.parse(planned(PLANK, rest(9, 30), PUSH_UPS)) });
  const GOOD = backupWith(data());
  const NEWER = /newer version of Exerciser/;
  const DAMAGED = /damaged or incomplete/;
  const UNRELATED = /isn't an Exerciser backup/;

  test.each<[string, Parameters<FakePhone['whenOpening']>[0], RegExp]>([
    ['data of a newer version', backupWith({ version: 15, anything: true }), NEWER],
    ['a newer kind of backup', backupWith(data(), { exerciserBackup: 2 }), NEWER],
    ['one cut short', GOOD.slice(0, -40), DAMAGED],
    ['one with a changed number', GOOD.replace('"amount":10', '"amount":90'), DAMAGED],
    ['an empty file', '', DAMAGED],
    ['a photo', '\ufffd\ufffd\ufffdJFIF\u0000', UNRELATED],
    ["another app's file", '{"version":13,"notes":[]}', UNRELATED],
    ['a list', '[1,2,3]', UNRELATED],
    ['nothing', 'null', UNRELATED],
    ['a file far too large', 'tooLarge', /too large/],
    ["a file that can't be read", 'failed', /couldn't be opened/],
  ])('%s', async (_, file, message) => {
    const phone = fakePhone();
    await openApp(phone);
    await tap('Got it');
    const before = phone.storage.read();
    await pick(phone, file);
    shows(message);
    shows(UNCHANGED);
    expect(screen.queryByRole('button', { name: 'Replace everything' })).toBeNull();
    expect(phone.storage.read()).toBe(before);
  });

  /** Data with the right version and checksum, but that the app would crash on or go wrong with. */
  const session = (changes: object) => ({
    '2026-12-22': { day: '2026-12-22', startedAt: 1, duration: 60, endedEarly: null, handLogged: false, items: [], ...changes },
  });
  const withRun = (marks: object) =>
    session({
      items: [{ ...RUN, name: 'Run', category: 'Cardio', skipped: false, result: { sets: [{ distance: 800 }], weight: null, ...marks } }],
    });
  /** The parts that differ from what `data` has, as this version stores them. */
  const current = () => ({
    version: 14, plans: [{ workouts: {}, repeatingItems: [], usualTimes: [] }], sessions: {}, sessionInProgress: null, goals: [],
    settings: { ...data().settings, reminders: { workout: true, evening: true, eveningTime: '19:00' } },
  });
  const planOf = (item: object) => ({ workouts: { '2026-12-24': { time: null, items: [item] } } });
  test.each<[string, object]>([
    ['no exercises', { exercises: undefined }],
    ["exercises that aren't a list", { exercises: { length: 3 } }],
    ['an exercise twice', { exercises: [...data().exercises, data().exercises[0]] }],
    ['a plan with an unknown exercise', planOf(exercise(1, 77, { type: 'reps', amount: 10 }))],
    ['a plan for no day', { workouts: { '2026-02-30': { time: null, items: [] } } }],
    ["a time that doesn't exist", { workouts: { '2026-12-24': { time: '25:00', items: [] } } }],
    ['a billion sets', planOf(exercise(1, 1, { type: 'reps', amount: 10, sets: 1e9 }))],
    ["an amount that isn't a number", planOf(exercise(1, 1, { type: 'reps', amount: '10' }))],
    ['an unknown kind of item', planOf({ id: 1, kind: 'constructor' })],
    ['ids that would be given out again', { nextItemId: 2 }],
    ['a session on another day than its own', { sessions: session({ day: '2026-12-21' }) }],
    ['two sessions of the same workout', {
      ...current(),
      sessions: { '2026-12-22': [0, 0].map((slot) => ({ ...session({ slot })['2026-12-22'] })) },
    }],
    ['no plans', { ...current(), plans: [] }],
    ['a session without items', { sessions: session({ items: null }) }],
    ['a poor signal that is neither there nor not', { sessions: withRun({ mayBeOff: 'yes' }) }],
    ['a run half broken off', { sessions: withRun({ brokenOff: 0 }) }],
    ['no rule for the streak', { settings: { ...data().settings, streakRules: [] } }],
    ['units nobody knows', { settings: { ...data().settings, units: { distance: 'leagues', weight: 'pounds' } } }],
    ['a workout going on nowhere', {
      sessionInProgress: {
        day: '2026-12-24', startedAt: 1, partStartedAt: 1, pausedAt: 1, pausedFor: 0, savedAt: 1, covered: 0,
        hadPoorSignal: false, items: [rest(1, 30)].map((each) => ({ ...each, skipped: false })),
        part: { kind: 'rest', item: 4, set: 0, seconds: 30 },
      },
    }],
    ["a version that isn't a number", { version: 'constructor' }],
    ['no version', { version: undefined }],
  ])('data with %s', async (_, changes) => {
    const phone = fakePhone();
    await openApp(phone);
    await tap('Got it');
    const before = phone.storage.read();
    await pick(phone, backupWith({ ...data(), ...changes }));
    shows(DAMAGED);
    expect(phone.storage.read()).toBe(before);
  });

  test('but the same data with a run that is marked as it should be is fine', async () => {
    await restoreOnNewPhone(backupWith({ ...data(), sessions: withRun({ mayBeOff: true, brokenOff: true }) }));
    await tap('Go to today');
    await openTab('Calendar');
    await tap('Tuesday 22 December, no exercise finished');
    expect(
      screen.getByRole('button', { name: 'Run, 0.5 miles, not finished. GPS was weak. Check the distance' }),
    ).toBeVisible();
  });

  test('and so is a day with two workouts', async () => {
    const sessions = { '2026-12-22': [0, 1].map((slot) => session({ slot })['2026-12-22']) };
    await restoreOnNewPhone(backupWith({ ...data(), ...current(), sessions }));
    isDoing('All restored');
  });

  test('another file can be chosen after it, and choosing none changes nothing', async () => {
    const phone = fakePhone();
    await openApp(phone);
    await pick(phone, 'not a backup');
    shows(UNRELATED);
    phone.whenOpening('cancelled');
    await tap('Choose a backup');
    expect(screen.queryByText(UNRELATED)).toBeNull();
    phone.whenOpening(GOOD);
    await tap('Choose a backup');
    isDoing('Replace?');
  });
});

describe("When the app's own data can't be opened", () => {
  const GOOD = backupWith(JSON.parse(planned(PLANK)));

  test('a backup can be restored in its place, after saving a copy of what is there', async () => {
    const stored = '{"version":13,"exerc';
    const phone = fakePhone({ stored });
    await openApp(phone);
    phone.whenOpening(GOOD);
    await tap('Restore a backup');
    await tap('Choose a backup');
    shows(/Data that can't be opened/);
    expect(phone.storage.read()).toBe(stored);
    await tap('Save a copy of it first');
    expect(phone.files).toEqual({ 'Exerciser damaged data 2026-12-24.json': stored });
    await tap('Replace everything');
    await tap('Go to today');
    expect(workout()).toEqual(['Plank, 1 minute, 1 set']);
  });

  test('a file that is no use leaves it as it was', async () => {
    const phone = fakePhone({ stored: 'broken' });
    await openApp(phone);
    phone.whenOpening('holiday photo');
    await tap('Restore a backup');
    await tap('Choose a backup');
    shows(UNCHANGED);
    await tap('Cancel');
    shows("Your data can't be opened");
    expect(phone.storage.read()).toBe('broken');
  });

  test('data of a newer version is copied as a backup that version can restore', async () => {
    const phone = fakePhone({ stored: '{"version":99,"anything":[1]}' });
    await openApp(phone);
    phone.whenOpening(GOOD);
    await tap('Restore a backup');
    await tap('Choose a backup');
    shows(/Installing that keeps it/);
    await tap('Save a copy of it first');
    phone.whenOpening(phone.files[NAME]);
    await tap('Cancel');
    await tap('Restore a backup');
    await tap('Choose a backup');
    shows(/newer version of Exerciser/);
  });
});
