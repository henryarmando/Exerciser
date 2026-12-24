import { act, render, screen, userEvent } from '@testing-library/react-native';

import { App } from '../src/App';
import type { FakePhone } from './fakePhone';

/** Opens the whole app on a fake phone. Closing it keeps what the phone has stored. */
export async function openApp(phone: FakePhone) {
  const { unmount } = await render(<App phone={phone} />);
  return { close: unmount };
}

const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

export const tap = (name: string) => user.press(screen.getByRole('button', { name }));
export const openTab = (name: string) => user.press(screen.getByRole('tab', { name }));

/** Lets animations run. To change the time the app sees, move the fake phone's clock. */
export const wait = (milliseconds: number) =>
  act(async () => void jest.advanceTimersByTime(milliseconds));
