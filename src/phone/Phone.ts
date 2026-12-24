/**
 * The only way the app reaches phone features. Nothing outside `src/phone` may
 * import a module that reads the clock, stores data or asks Android anything.
 * Tests replace this whole interface with `tests/fakePhone.ts`.
 */
export interface Phone {
  /** The installed version, such as "0.1.0". */
  appVersion: string;
  clock: Clock;
  storage: Storage;
  appearance: Appearance;
}

type Unsubscribe = () => void;

export interface Clock {
  now(): Date;
  /**
   * Calls back about once a second while the app is on screen, and at once when
   * it returns to the screen. Always read `now()`; never count the calls.
   */
  onTick(listener: () => void): Unsubscribe;
}

/** Holds one piece of text. What it means is up to `src/data`. */
export interface Storage {
  read(): string | null;
  /** The text is safely stored once this returns. */
  write(text: string): void;
}

export interface Appearance {
  /** Returns the same object until something changes. */
  current(): AppearanceSettings;
  onChange(listener: () => void): Unsubscribe;
}

export interface AppearanceSettings {
  darkMode: boolean;
  reducedMotion: boolean;
}
