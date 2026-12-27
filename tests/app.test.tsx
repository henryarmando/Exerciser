import { act, screen } from '@testing-library/react-native';

import { fakePhone } from './fakePhone';
import { openApp, openTab, pressBack, tap, wait } from './openApp';

const welcome = 'Welcome. Everything you plan and do stays on this phone.';

describe('Tabs', () => {
  test('the app opens on Today', async () => {
    await openApp(fakePhone({ now: '2026-12-24T09:00' }));

    expect(screen.getByRole('tab', { name: 'Today' })).toBeSelected();
    expect(screen.getByRole('header', { name: 'Thursday' })).toBeVisible();
    expect(screen.getByText('24 December')).toBeVisible();
    expect(screen.getByText('Nothing planned today')).toBeVisible();
  });

  test.each([
    ['Calendar', 'Tap a day to see it or plan it'],
    ['Exercises', '25 in your library'],
    ['Reports', 'Nothing to report yet'],
    ['Goals', 'No goals yet'],
  ])('%s can be reached and explains what will appear there', async (tab, emptyState) => {
    await openApp(fakePhone());

    await openTab(tab);
    expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    expect(screen.getByRole('header', { name: tab })).toBeVisible();
    expect(screen.getByText(emptyState)).toBeVisible();

    await openTab('Today');
    expect(screen.getByRole('tab', { name: 'Today' })).toBeSelected();
    expect(screen.getByText('Nothing planned today')).toBeVisible();
  });

  test('Settings shows which version is installed', async () => {
    await openApp(fakePhone());
    await tap('Settings');
    expect(screen.getByRole('header', { name: 'Settings' })).toBeVisible();
    expect(screen.getByText('Version 1.2.3')).toBeVisible();
    // The tabs stay in reach, and Back leads to where it was opened
    await pressBack();
    expect(screen.getByRole('tab', { name: 'Today' })).toBeSelected();
    expect(screen.queryByText('Version 1.2.3')).toBeNull();
  });
});

describe('Clock', () => {
  test('Today moves on to the next day at midnight', async () => {
    const phone = fakePhone({ now: '2026-12-31T23:59:59' });
    await openApp(phone);
    expect(screen.getByRole('header', { name: 'Thursday' })).toBeVisible();
    expect(screen.getByText('31 December')).toBeVisible();

    await act(async () => phone.moveClockTo('2027-01-01T00:00:00'));

    expect(screen.getByRole('header', { name: 'Friday' })).toBeVisible();
    expect(screen.getByText('1 January')).toBeVisible();
  });
});

describe('Look', () => {
  const lightText = '#1c1210';
  const darkText = '#fff4f0';

  test('dark mode follows the phone, including while the app is open', async () => {
    const phone = fakePhone({ darkMode: false });
    await openApp(phone);
    expect(screen.getByText('Nothing planned today')).toHaveStyle({ color: lightText });

    await act(async () => phone.changeAppearance({ darkMode: true }));
    expect(screen.getByText('Nothing planned today')).toHaveStyle({ color: darkText });
  });

  test('content rises into place when a tab opens', async () => {
    await openApp(fakePhone({ reducedMotion: false }));
    await openTab('Reports');
    expect(fadeOf(screen.getByText('Nothing to report yet'))).toBeLessThan(0.5);

    await wait(1000);
    expect(fadeOf(screen.getByText('Nothing to report yet'))).toBe(1);
  });

  test('content is in place at once when the phone asks for reduced motion', async () => {
    await openApp(fakePhone({ reducedMotion: true }));
    await openTab('Reports');
    expect(fadeOf(screen.getByText('Nothing to report yet'))).toBe(1);

    await openTab('Today');
    await openTab('Reports');
    expect(fadeOf(screen.getByText('Nothing to report yet'))).toBe(1);
  });
});

describe('Saved data', () => {
  test('a dismissed welcome stays dismissed after closing and reopening the app', async () => {
    const phone = fakePhone();
    const app = await openApp(phone);
    expect(screen.getByText(welcome)).toBeVisible();
    await tap('Got it');
    expect(screen.queryByText(welcome)).toBeNull();

    await app.close();
    await openApp(phone);

    expect(screen.getByText('Nothing planned today')).toBeVisible();
    expect(screen.queryByText(welcome)).toBeNull();
  });

  test('stored data carries a version', async () => {
    const phone = fakePhone();
    await openApp(phone);
    await tap('Got it');
    expect(JSON.parse(phone.storage.read()!)).toMatchObject({ version: 14 });
  });

  test.each([
    ['from a newer version of the app', '{"version":999}', /Install the latest version/],
    ['that is damaged', '{"version":1,"welc', /Nothing has been changed or deleted/],
  ])('data %s is explained and left untouched', async (_, stored, explanation) => {
    const phone = fakePhone({ stored });
    await openApp(phone);

    expect(screen.getByText("Your data can't be opened")).toBeVisible();
    expect(screen.getByText(explanation)).toBeVisible();
    expect(phone.storage.read()).toBe(stored);
  });
});

/** How far text has faded in, from 0 to 1. `toBeVisible` only sees where an animation started. */
function fadeOf(text: ReturnType<typeof screen.getByText>) {
  let element = text.parent;
  while (element && element.props.jestAnimatedStyle?.value.opacity === undefined) element = element.parent;
  if (!element) throw new Error('The text is not inside anything that fades in');
  return element.props.jestAnimatedStyle.value.opacity;
}
