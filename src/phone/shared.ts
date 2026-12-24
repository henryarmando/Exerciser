import {
  AccessibilityInfo,
  Appearance as SystemAppearance,
  AppState,
  type ColorSchemeName,
} from 'react-native';

import type { Appearance, AppearanceSettings, Clock } from './Phone';

export const clock: Clock = {
  now: () => new Date(),
  onTick(listener) {
    const interval = setInterval(listener, 1000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') listener();
    });
    return () => {
      clearInterval(interval);
      appState.remove();
    };
  },
};

const isDark = (scheme: ColorSchemeName | null | undefined) => scheme === 'dark';

// Android answers the reduced-motion question a moment after launch. Until then,
// stay still rather than risk moving for someone who asked for no motion.
let settings: AppearanceSettings = {
  darkMode: isDark(SystemAppearance.getColorScheme()),
  reducedMotion: true,
};
const listeners = new Set<() => void>();

function change(changes: Partial<AppearanceSettings>) {
  settings = { ...settings, ...changes };
  listeners.forEach((listener) => listener());
}

SystemAppearance.addChangeListener(({ colorScheme }) => change({ darkMode: isDark(colorScheme) }));
AccessibilityInfo.addEventListener('reduceMotionChanged', (reducedMotion) => change({ reducedMotion }));
void AccessibilityInfo.isReduceMotionEnabled().then((reducedMotion) => change({ reducedMotion }));

export const appearance: Appearance = {
  current: () => settings,
  onChange(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
