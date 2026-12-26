import Store from 'expo-sqlite/kv-store';
import { PermissionsAndroid, Platform, Share, Vibration } from 'react-native';

import { LockedPhone } from '../../modules/locked-phone';
import { version } from '../../package.json';
import type { Phone } from './Phone';
import { appearance, clock } from './shared';

const KEY = 'exerciser';

const { PERMISSIONS, RESULTS } = PermissionsAndroid;

const wakes = new Map<number, () => void>();
let lastWakeId = 0;
LockedPhone.addListener('onWake', ({ id }) => {
  const listener = wakes.get(id);
  wakes.delete(id);
  listener?.();
});

export const realPhone: Phone = {
  appVersion: version,
  clock: {
    ...clock,
    // Not setTimeout, which React Native stops when the phone is locked
    wakeAt(time, listener) {
      const id = ++lastWakeId;
      wakes.set(id, listener);
      LockedPhone.wakeAfter(id, time.getTime() - Date.now());
      return () => {
        if (wakes.delete(id)) LockedPhone.cancelWake(id);
      };
    },
  },
  appearance,
  storage: {
    read: () => Store.getItemSync(KEY),
    write: (text) => Store.setItemSync(KEY, text),
  },
  sound: { play: (name) => LockedPhone.playSound(name) },
  vibration: { vibrate: () => Vibration.vibrate(150) },
  screen: {
    keepOn() {
      LockedPhone.keepScreenOn(true);
      return () => LockedPhone.keepScreenOn(false);
    },
  },
  location: {
    async requestAccess() {
      const { ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION } = PERMISSIONS;
      const answers = await PermissionsAndroid.requestMultiple([ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION]);
      // Android lets the user allow only an approximate location, which can't measure distance.
      return answers[ACCESS_FINE_LOCATION] === RESULTS.GRANTED;
    },
    watch(listener) {
      const readings = LockedPhone.addListener('onLocation', ({ time, ...reading }) =>
        listener({ ...reading, time: new Date(time) }),
      );
      LockedPhone.startLocation();
      return () => {
        LockedPhone.stopLocation();
        readings.remove();
      };
    },
  },
  whileLocked: {
    async requestNotificationAccess() {
      if (Number(Platform.Version) < 33) return true; // Older versions don't ask
      return (await PermissionsAndroid.request(PERMISSIONS.POST_NOTIFICATIONS)) === RESULTS.GRANTED;
    },
    start({ title, text, usesLocation, endsAt }) {
      LockedPhone.startRunningLocked(title, text, usesLocation, endsAt?.getTime() ?? null);
      return () => LockedPhone.stopRunningLocked();
    },
  },
  shareText: (text) => void Share.share({ message: text }),
};
