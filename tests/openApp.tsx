import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { DeviceEventEmitter } from 'react-native';
import { createGestureController } from 'react-native-gesture-handler/jest-utils';

import { App } from '../src/App';
import type { FakePhone } from './fakePhone';

/** Opens the whole app on a fake phone. Closing it keeps what the phone has stored. */
export async function openApp(phone: FakePhone) {
  const { unmount } = await render(<App phone={phone} />);
  return { close: unmount };
}

const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

export const tap = (name: string) => user.press(screen.getByRole('button', { name }));
export const choose = (role: 'radio' | 'checkbox' | 'switch', name: string) => user.press(screen.getByRole(role, { name }));
/** Settings has no tab of its own. It opens from Today. */
export async function openTab(name: string) {
  await user.press(screen.getByRole('tab', { name: name === 'Settings' ? 'Today' : name }));
  if (name === 'Settings') await tap(name);
}

/** Presses the phone's own Back button. */
export const pressBack = () => act(async () => void DeviceEventEmitter.emit('hardwareBackPress'));

/** Replaces what is in a text field. */
export async function type(label: string, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.type(field, text);
}

/** Lets animations run. To change the time the app sees, move the fake phone's clock. */
export const wait = (milliseconds: number) =>
  act(async () => void jest.advanceTimersByTime(milliseconds));

/** Drags the row with this label by its handle, down the screen or up if negative, and lets go. */
export async function drag(row: string, distance: number) {
  const finger = createGestureController<{ absoluteY: number }>(`Drag ${row}`);
  const start = 300;
  await act(async () => finger.begin({ absoluteY: start }));
  await act(async () => finger.activate({ absoluteY: start }));
  for (const part of [0.25, 0.5, 0.75, 1]) {
    await act(async () => finger.update({ absoluteY: start + distance * part }));
    await wait(16);
  }
  await act(async () => finger.end({ absoluteY: start + distance }));
  await wait(16);
}

/** Uses one of the extra actions a screen reader offers on something. */
export const doAction = (name: string, action: string) =>
  fireEvent(screen.getByLabelText(name), 'accessibilityAction', { nativeEvent: { actionName: action } });
