import { createContext, useContext, useSyncExternalStore } from 'react';

import type { AppearanceSettings, Phone } from './Phone';

const PhoneContext = createContext<Phone | null>(null);

export const PhoneProvider = PhoneContext.Provider;

export function usePhone(): Phone {
  const phone = useContext(PhoneContext);
  if (!phone) throw new Error('usePhone must be used inside PhoneProvider');
  return phone;
}

export function useAppearance(): AppearanceSettings {
  const { appearance } = usePhone();
  return useSyncExternalStore(appearance.onChange, appearance.current);
}

/** Midnight at the start of today, in the phone's local time. Moves on at midnight. */
export function useToday(): Date {
  const { clock } = usePhone();
  const midnight = useSyncExternalStore(clock.onTick, () => clock.now().setHours(0, 0, 0, 0));
  return new Date(midnight);
}
