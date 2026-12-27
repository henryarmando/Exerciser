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
  sound: Sound;
  vibration: Vibration;
  screen: Screen;
  location: Location;
  notifications: Notifications;
  reminders: Reminders;
  whileLocked: WhileLocked;
  backupFiles: BackupFiles;
}

type Unsubscribe = () => void;

export interface Clock {
  now(): Date;
  /**
   * Milliseconds that always pass at the same pace, also while the phone sleeps, whatever
   * the user does to the phone's time. Only the difference between two of them means anything.
   */
  steady(): number;
  /**
   * Calls back about once a second while the app is on screen, and at once when
   * it returns to the screen. Always read `now()`; never count the calls.
   */
  onTick(listener: () => void): Unsubscribe;
  /**
   * Calls back once at an exact time. With the phone locked this only works while
   * `whileLocked` is running, and otherwise comes late. So always read `now()`.
   */
  wakeAt(time: Date, listener: () => void): Unsubscribe;
}

export type SoundName = 'countdown' | 'exerciseComplete' | 'workoutComplete';

export interface Sound {
  /**
   * Plays over other apps' audio, which is lowered until the sound ends and never paused.
   * Nothing else in the app touches other apps' audio.
   */
  play(name: SoundName): void;
}

export interface Vibration {
  /** One short, light vibration. */
  vibrate(): void;
}

export interface Screen {
  /** Stops the screen turning off by itself. The user can still lock the phone. */
  keepOn(): Unsubscribe;
}

export interface Location {
  /** Asks the user if needed, for access "while using the app" only. */
  requestAccess(): Promise<boolean>;
  /**
   * Reads the position about once a second. Needs access. With the phone locked it
   * only works while `whileLocked` is running with `usesLocation`.
   */
  watch(listener: (reading: LocationReading) => void): Unsubscribe;
}

export interface LocationReading {
  latitude: number;
  longitude: number;
  /** How far out the phone thinks it may be, in metres. */
  accuracy: number | null;
  /** In metres a second. */
  speed: number | null;
  time: Date;
}

export interface Notifications {
  /** Asks the user if needed. Android shows its question only until it was refused twice. */
  requestAccess(): Promise<boolean>;
  /** Whether a reminder would be seen now. The user can change it in the phone's settings at any time. */
  isAllowed(): boolean;
  /** Asks the user, or opens the phone's settings for this app if Android no longer asks. */
  turnOn(): Promise<void>;
}

/** Notifications that arrive by themselves, also with the app closed and after the phone restarts. */
export interface Reminders {
  /**
   * Takes all there are from today on, instead of those from before. One left out is also taken off
   * the screen. One whose time had already passed when it was first handed over never arrives, and
   * one that arrived doesn't come again, so today's can always be included.
   */
  replaceAll(reminders: Reminder[]): void;
  /** Calls back when the user taps one while the app is running. Otherwise tapping just starts the app. */
  onOpen(listener: () => void): Unsubscribe;
}

export interface Reminder {
  /** Says what it is and when, so that another time makes it another reminder. */
  id: string;
  /** By the phone's clock wherever it is then, as '2026-12-24T07:00'. */
  at: string;
  title: string;
  text: string;
}

export interface WhileLocked {
  /**
   * Keeps the app running with the phone locked, showing a silent notification until stopped.
   * Without access to notifications the app still runs, but Android hides it.
   * Only call it while the app is on screen.
   */
  start(options: LockedNotification & { usesLocation: boolean }): RunningWhileLocked;
}

export interface RunningWhileLocked {
  /** Changes what the notification says. Also works with the phone locked. */
  update(notification: LockedNotification): void;
  stop(): void;
}

export interface LockedNotification {
  title: string;
  text: string;
  /** Runs by itself, up from `since` or down to `endsAt`. Null shows no clock. */
  clock: { since: Date } | { endsAt: Date } | null;
}

/** Holds one piece of text. What it means is up to `src/data`. */
export interface Storage {
  read(): string | null;
  /** The text is safely stored once this returns. */
  write(text: string): void;
}

/** One file at a time, in a place the user chooses on the phone's own screen for it. Needs no access. */
export interface BackupFiles {
  /** The user may change the name. An older file they choose is replaced. */
  save(name: string, text: string): Promise<SavedFile>;
  open(): Promise<OpenedFile>;
  /** Whether the app was closed before the last file was saved, perhaps leaving an empty one. Says so only once. */
  wasSaveCutOff(): boolean;
}

/** `saved` only if the whole file was seen to be there. `unsure` if it was written, but couldn't be read back. */
export type SavedFile = 'saved' | 'cancelled' | 'noSpace' | 'failed' | 'unsure';

export type OpenedFile = { state: 'opened'; text: string } | { state: 'cancelled' | 'tooLarge' | 'failed' };

export interface Appearance {
  /** Returns the same object until something changes. */
  current(): AppearanceSettings;
  onChange(listener: () => void): Unsubscribe;
}

export interface AppearanceSettings {
  darkMode: boolean;
  reducedMotion: boolean;
}
