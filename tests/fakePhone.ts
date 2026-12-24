import type { AppearanceSettings, Phone } from '../src/phone/Phone';

interface Options extends Partial<AppearanceSettings> {
  /** Local time, such as '2026-12-24T09:00'. */
  now?: string;
  /** What an earlier run of the app left in storage. */
  stored?: string | null;
}

export interface FakePhone extends Phone {
  /** Moves the clock, as if time passed or the phone woke up later. */
  moveClockTo(localTime: string): void;
  /** Changes the phone's own settings while the app is open. */
  changeAppearance(changes: Partial<AppearanceSettings>): void;
}

/** A phone whose clock, storage and appearance the test controls. */
export function fakePhone({
  now = '2026-12-24T09:00',
  stored = null,
  darkMode = false,
  reducedMotion = true, // So tests needn't wait for animations unless they're about them
}: Options = {}): FakePhone {
  let time = new Date(now);
  let settings: AppearanceSettings = { darkMode, reducedMotion };
  const ticks = listeners();
  const appearanceChanges = listeners();

  return {
    appVersion: '1.2.3',
    clock: { now: () => new Date(time), onTick: ticks.add },
    storage: {
      read: () => stored,
      write: (text) => void (stored = text),
    },
    appearance: { current: () => settings, onChange: appearanceChanges.add },

    moveClockTo(localTime) {
      time = new Date(localTime);
      ticks.call();
    },
    changeAppearance(changes) {
      settings = { ...settings, ...changes };
      appearanceChanges.call();
    },
  };
}

function listeners() {
  const all = new Set<() => void>();
  return {
    add(listener: () => void) {
      all.add(listener);
      return () => void all.delete(listener);
    },
    call: () => all.forEach((listener) => listener()),
  };
}
