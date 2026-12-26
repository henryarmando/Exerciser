import { act, screen } from '@testing-library/react-native';

import { fakePhone, type FakePhone } from './fakePhone';
import { openApp, openTab, tap } from './openApp';
import { amongTrees, openSky, place, record, standStill, straight, track, type Reading } from './routes';

/** Opens the temporary test screen from Settings. */
async function openTest(phone: FakePhone) {
  const app = await openApp(phone);
  await openTab('Settings');
  await tap('Locked-phone test');
  return app;
}

const passTime = (phone: FakePhone, seconds: number) => act(async () => phone.passTime(seconds));
const unlock = (phone: FakePhone) => act(async () => phone.unlock());

describe('A timer with the phone locked', () => {
  test('beeps at 3, 2 and 1, then ends on time with the exercise sound', async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00' });
    await openTest(phone);
    await tap('Start 20-minute timer');
    expect(screen.getByText('20:00')).toBeVisible();

    phone.lock();
    await passTime(phone, 20 * 60 - 4);
    expect(phone.heard).toEqual([]); // Music is left alone until the last 3 seconds
    await passTime(phone, 60);

    expect(phone.heard).toEqual([
      '09:19:57 countdown',
      '09:19:58 countdown',
      '09:19:59 countdown',
      '09:20:00 exerciseComplete',
    ]);
    expect(phone.vibrations).toBe(1);

    await unlock(phone);
    expect(screen.getByText('The 20-minute timer ended at 09:20:00, 0.00 s late.')).toBeVisible();
    expect(screen.getByText('Beeps played: 3 (0.00 s late), 2 (0.00 s late), 1 (0.00 s late).')).toBeVisible();
  });

  test('the 1-minute timer ends with the Workout sound', async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00' });
    await openTest(phone);
    await tap('Start 1-minute timer');
    phone.lock();
    await passTime(phone, 60);
    expect(phone.heard.at(-1)).toBe('09:01:00 workoutComplete');
  });

  test('counts down on screen while the phone is unlocked', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start 20-minute timer');
    await passTime(phone, 61);
    expect(screen.getByText('18:59')).toBeVisible();
  });

  test('the notification shows and the screen stays on only while it runs', async () => {
    const phone = fakePhone();
    await openTest(phone);
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);

    await tap('Start 1-minute timer');
    expect(phone.notification()).toBe('Timer running 1:00');
    expect(phone.isScreenKeptOn()).toBe(true);

    phone.lock();
    await passTime(phone, 15);
    expect(phone.notification()).toBe('Timer running 0:45');
    await unlock(phone);

    await passTime(phone, 60);
    expect(phone.notification()).toBeNull();
    expect(phone.isScreenKeptOn()).toBe(false);
  });

  test('a stopped timer makes no sound', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start 1-minute timer');
    await passTime(phone, 30);
    await tap('Stop test');
    await passTime(phone, 60);

    expect(screen.getByText('Timer stopped before the end.')).toBeVisible();
    expect(phone.heard).toEqual([]);
    expect(phone.notification()).toBeNull();
  });

  test('a phone that puts the app to sleep is reported, without playing beeps that are too late', async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00', stopsLockedApps: true });
    await openTest(phone);
    await tap('Start 1-minute timer');
    phone.lock();
    await passTime(phone, 90);
    expect(phone.heard).toEqual([]);

    await unlock(phone);
    expect(phone.heard).toEqual(['09:01:30 workoutComplete']);
    expect(screen.getByText('The 1-minute timer ended at 09:01:30, 30.00 s late.')).toBeVisible();
    expect(screen.getByText('Beeps played: none.')).toBeVisible();
  });

  test('a beep that would mark the wrong moment is left out, and the rest stay on time', async () => {
    const phone = fakePhone({ now: '2026-12-24T09:00', stopsLockedApps: true });
    await openTest(phone);
    await tap('Start 1-minute timer');
    phone.lock();
    await passTime(phone, 57.8);
    await unlock(phone);
    await passTime(phone, 3);
    expect(phone.heard).toEqual(['09:00:58 countdown', '09:00:59 countdown', '09:01:00 workoutComplete']);
  });

  test('works without notification access, and says what is missing', async () => {
    const phone = fakePhone({ allowsNotifications: false });
    await openTest(phone);
    await tap('Start 1-minute timer');
    phone.lock();
    await passTime(phone, 60);
    await unlock(phone);

    expect(phone.heard).toHaveLength(4);
    expect(screen.getByText('Notifications are off, so Android hides the one for this test.')).toBeVisible();
  });
});

test('each of the three sounds can be played on its own', async () => {
  const phone = fakePhone({ now: '2026-12-24T09:00' });
  await openTest(phone);
  await tap('Play countdown beep');
  await tap('Play exercise complete');
  await tap('Play workout complete');
  expect(phone.heard).toEqual(['09:00:00 countdown', '09:00:00 exerciseComplete', '09:00:00 workoutComplete']);
});

describe('A GPS walk with the phone locked', () => {
  /** Walks a recorded route, one reading a second. A null is a second without any reading. */
  async function walk(phone: FakePhone, readings: (Reading | null)[]) {
    phone.lock();
    await act(async () => {
      for (const reading of readings) {
        phone.passTime(1);
        if (reading) phone.reportLocation(reading);
      }
    });
    await unlock(phone);
  }

  async function measure(readings: (Reading | null)[]) {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start GPS walk');
    await walk(phone, readings);
    await tap('Stop test');
    return metresShown();
  }

  const metresShown = () => Number(/Distance: (\d+) m/.exec(screen.getByText(/^Distance: /).props.children)![1]);

  function expectWithin(measured: number, percent: number, actual: number) {
    expect(measured).toBeGreaterThanOrEqual(actual * (1 - percent / 100));
    expect(measured).toBeLessThanOrEqual(actual * (1 + percent / 100));
  }

  test.each([
    ['a straight 500 m under open sky', straight, 500, openSky],
    ['two laps of a track under open sky', track, 800, openSky],
    ['a straight 500 m with noisy readings', straight, 500, amongTrees],
    ['two laps of a track with noisy readings', track, 800, amongTrees],
  ])('%s is measured within 5%%', async (_, route, metres, quality) => {
    expectWithin(await measure(record(route, metres, quality)), 5, metres);
  });

  test.each([
    ['under open sky', openSky],
    ['with noisy readings', amongTrees],
  ])('standing still for 20 minutes %s adds nothing', async (_, quality) => {
    expect(await measure(standStill(20 * 60, quality))).toBe(0);
  });

  test('readings that say they are inaccurate are ignored', async () => {
    const route = record(straight, 500, openSky).map((reading, second) =>
      second % 5 === 0 ? { ...reading, ...place(second * 3, 400), accuracy: 60 } : reading,
    );
    expectWithin(await measure(route), 5, 500);
    expect(screen.getByText(/dropped/)).toHaveTextContent(/: 302 used, 76 dropped/);
  });

  test('impossible jumps are ignored even when they claim to be accurate', async () => {
    const route = record(straight, 500, openSky).map((reading, second) =>
      second % 60 === 30 ? { ...reading, ...place(0, 900) } : reading,
    );
    expectWithin(await measure(route), 5, 500);
  });

  test.each([
    ['now and then', (second: number) => second % 60 < 25],
    ['all the time', () => true],
  ])('a walk is measured even if the phone wrongly says %s that it stands still', async (_, isWrong) => {
    const route = record(straight, 500, openSky).map((reading, second) =>
      isWrong(second) ? { ...reading, speed: 0 } : reading,
    );
    expectWithin(await measure(route), 5, 500);
  });

  test('a recording of the walk can be shared without saying where it was', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start GPS walk');
    await walk(phone, [
      { ...place(0, 0), accuracy: 4, speed: 0 },
      { ...place(3, -4), accuracy: 5, speed: 1.44 },
    ]);
    await tap('Stop test');
    expect(phone.shared).toEqual([]);
    await tap('Share walk recording');
    expect(phone.shared).toEqual(['0,0,0,4,0\n1,3,-4,5,1.4']);
  });

  test('a first position that was wrong adds no distance', async () => {
    const [first, ...rest] = record(straight, 500, openSky);
    expectWithin(await measure([{ ...first, ...place(0, 2000) }, ...rest]), 5, 500);
  });

  test('a lost signal is bridged with a straight line', async () => {
    const route = record(straight, 500, openSky).map((reading, second) =>
      second > 100 && second < 160 ? null : reading,
    );
    expectWithin(await measure(route), 5, 500);
    expect(screen.getByText(/Longest gap: 60 s/)).toBeVisible();
  });

  test('the distance on screen follows every few steps, instead of jumping', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start GPS walk');
    const shown: number[] = [];
    for (const reading of record(straight, 60, openSky)) {
      await act(async () => {
        phone.passTime(1);
        phone.reportLocation(reading);
      });
      shown.push(Number(/^(\d+) m$/.exec(screen.getByText(/^\d+ m$/).props.children)![1]));
    }
    const jumps = shown.slice(1).map((metres, index) => metres - shown[index]);
    expect(Math.min(...jumps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...jumps)).toBeLessThanOrEqual(4);
    expectWithin(shown.at(-1)!, 5, 60);
  });

  test('says whether the signal is good', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start GPS walk');
    expect(screen.getByText(/GPS signal is poor/)).toBeVisible();

    await walk(phone, standStill(5, openSky));
    expect(screen.getByText(/GPS signal is good/)).toBeVisible();

    await passTime(phone, 15);
    expect(screen.getByText(/GPS signal is poor/)).toBeVisible();
  });

  test('uses location only while it runs', async () => {
    const phone = fakePhone();
    await openTest(phone);
    await tap('Start GPS walk');
    expect(phone.notification()).toBe('Measuring distance 0:00');
    expect(phone.isUsingLocation()).toBe(true);
    await tap('Stop test');
    expect(phone.isUsingLocation()).toBe(false);
  });

  test('without location access it explains, and timers still work', async () => {
    const phone = fakePhone({ allowsLocation: false });
    await openTest(phone);
    await tap('Start GPS walk');
    expect(screen.getByText(/Distance needs precise location access/)).toBeVisible();
    expect(phone.notification()).toBeNull();

    await tap('Start 1-minute timer');
    await passTime(phone, 60);
    expect(phone.heard).toHaveLength(4);
  });
});

test('closing the app ends a running test', async () => {
  const phone = fakePhone();
  const app = await openTest(phone);
  await tap('Start GPS walk');
  await app.close();
  expect(phone.isUsingLocation()).toBe(false);
  expect(phone.notification()).toBeNull();
});

test('the test screen leads back to Settings', async () => {
  await openTest(fakePhone());
  await tap('Back to Settings');
  expect(screen.getByRole('header', { name: 'Settings' })).toBeVisible();
});
