import { loadAsync } from 'expo-font';

import { version } from '../../package.json';
import type { Phone } from './Phone';
import { appearance, clock } from './shared';

// The browser preview only. On Android the typeface is built into the app.
void loadAsync({
  Onest_500Medium: require('@expo-google-fonts/onest/500Medium/Onest_500Medium.ttf'),
  Onest_600SemiBold: require('@expo-google-fonts/onest/600SemiBold/Onest_600SemiBold.ttf'),
  Onest_700Bold: require('@expo-google-fonts/onest/700Bold/Onest_700Bold.ttf'),
});

const KEY = 'exerciser';

export const realPhone: Phone = {
  appVersion: version,
  clock: {
    ...clock,
    steady: () => performance.now(),
    wakeAt(time, listener) {
      const timeout = setTimeout(listener, time.getTime() - Date.now());
      return () => clearTimeout(timeout);
    },
  },
  appearance,
  storage: {
    read: () => localStorage.getItem(KEY),
    write: (text) => localStorage.setItem(KEY, text),
  },
  // The preview is for looking at screens, so these do nothing.
  sound: { play() {} },
  vibration: { vibrate() {} },
  screen: { keepOn: () => () => {} },
  location: { requestAccess: async () => true, watch: () => () => {} },
  // `?blocked` in the address shows what Settings says when notifications are refused
  notifications: {
    requestAccess: async () => true,
    isAllowed: () => !location.search.includes('blocked'),
    async turnOn() {},
  },
  reminders: { replaceAll() {}, onOpen: () => () => {} },
  whileLocked: { start: () => ({ update() {}, stop() {} }) },
  backupFiles: {
    async save(name, text) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      link.download = name;
      link.click();
      return 'saved';
    },
    open: () =>
      new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.oncancel = () => resolve({ state: 'cancelled' });
        input.onchange = async () => resolve({ state: 'opened', text: await input.files![0].text() });
        input.click();
      }),
    wasSaveCutOff: () => false,
  },
};
