import Store from 'expo-sqlite/kv-store';

import { version } from '../../package.json';
import type { Phone } from './Phone';
import { appearance, clock } from './shared';

const KEY = 'exerciser';

export const realPhone: Phone = {
  appVersion: version,
  clock,
  appearance,
  storage: {
    read: () => Store.getItemSync(KEY),
    write: (text) => Store.setItemSync(KEY, text),
  },
};
