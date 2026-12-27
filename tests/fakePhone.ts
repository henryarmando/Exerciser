import type { AppearanceSettings, LocationReading, LockedNotification, OpenedFile, Phone, SavedFile, SoundName } from '../src/phone/Phone';
import { fakeReminders } from './fakeReminders';

interface Options extends Partial<AppearanceSettings> {
  /** Local time, such as '2026-12-24T09:00'. */
  now?: string;
  /** What an earlier run of the app left in storage. */
  stored?: string | null;
  /** How the user answers when Android asks for access. */
  allowsLocation?: boolean;
  allowsNotifications?: boolean;
  /** A phone that puts apps to sleep when locked, even one that is running while locked. */
  stopsLockedApps?: boolean;
  /** How long showing or changing the notification takes, in milliseconds. On a real phone that is never nothing. */
  notifyingTakes?: number;
  /** How long getting ready to run while locked takes, in milliseconds. */
  startingTakes?: number;
  /** The app was closed while the user was choosing where to save a file. */
  saveWasCutOff?: boolean;
}

export interface FakePhone extends Phone {
  /** Moves the clock, as if time passed or the phone woke up later. */
  moveClockTo(localTime: string): void;
  /** The user changes the phone's time in its settings. No time passes. */
  changeClockTo(localTime: string): void;
  /** Lets time pass, waking the app whenever it asked to be. */
  passTime(seconds: number): void;
  /** Changes the phone's own settings while the app is open. */
  changeAppearance(changes: Partial<AppearanceSettings>): void;
  /** With the phone locked, the app only runs if it asked to. */
  lock(): void;
  unlock(): void;
  /** What GPS reports next, if the app is listening and able to hear it. */
  reportLocation(reading: Omit<LocationReading, 'time'>): void;
  /** Everything heard since the phone was made, as "09:20:00 countdown". */
  heard: string[];
  vibrations: number;
  /** The notification on show with its clock if it has one, as "Timer running 19:59", or null. */
  notification(): string | null;
  isScreenKeptOn(): boolean;
  isUsingLocation(): boolean;
  /** How often the app asked to use location. */
  locationRequests: number;
  /** Every reminder that arrived, as "2026-12-24 07:00:00 Title. Text". */
  reminded: string[];
  /** The titles of the reminders on show now. */
  remindersOnShow(): string[];
  /** The user taps a reminder while the app is open. */
  openReminder(): void;
  /** Turned off, and on again at this time. Close the app first. Whatever was on show is gone. */
  restart(localTime: string): void;
  /** The user allows or blocks notifications in the phone's own settings. */
  changeNotificationAccess(isAllowed: boolean): void;
  /** How often Android showed its question about notifications. */
  notificationQuestions: number;
  /** How often the app opened the phone's settings for its notifications. */
  notificationSettingsOpened: number;
  /** The files the app saved, by name, with what is in them. */
  files: Record<string, string>;
  /** What happens each time the app saves a file, until this changes. */
  whenSaving(outcome: SavedFile): void;
  /** What the user chooses when asked for a file: its text, or what goes wrong. */
  whenOpening(chosen: string | Exclude<OpenedFile['state'], 'opened'>): void;
  /** Storage is full from now on, or no longer. */
  fillStorage(isFull: boolean): void;
}

/** A phone whose clock, location, storage and settings the test controls. */
export function fakePhone({
  now = '2026-12-24T09:00',
  stored = null,
  darkMode = false,
  reducedMotion = true, // So tests needn't wait for animations unless they're about them
  allowsLocation = true,
  allowsNotifications = true,
  stopsLockedApps = false,
  notifyingTakes = 0,
  startingTakes = 0,
  saveWasCutOff = false,
}: Options = {}): FakePhone {
  let time = new Date(now).getTime();
  let steady = 5_000_000; // The phone had been on for a while
  let settings: AppearanceSettings = { darkMode, reducedMotion };
  const ticks = listeners();
  const appearanceChanges = listeners();
  const wakes = new Set<{ at: number; listener: () => void }>();
  const watchers = listeners<LocationReading>();
  const heard: string[] = [];
  let vibrations = 0;
  let isLocked = false;
  let screenHolds = 0;
  let locationAllowed = false;
  let locationRequests = 0;
  let notificationsAllowed = false;
  let notificationQuestions = 0;
  let notificationRefusals = 0;
  let notificationSettingsOpened = 0;
  const reminderTaps = listeners();
  const reminders = fakeReminders(() => time, () => notificationsAllowed);
  const files: Record<string, string> = {};
  let savingEnds: SavedFile = 'saved';
  let opens: OpenedFile = { state: 'cancelled' };
  let isStorageFull = false;
  let running: (LockedNotification & { usesLocation: boolean }) | null = null;

  const isAwake = () => !isLocked || (running !== null && !stopsLockedApps);

  function moveTo(target: number) {
    steady += Math.max(0, target - time);
    time = target;
  }

  /** Time passes while the app is busy, so nothing can wake it meanwhile. */
  function beBusy(milliseconds: number) {
    steady += milliseconds;
    time += milliseconds;
  }

  /** Android asks no more once it was refused twice. */
  function askAboutNotifications() {
    if (notificationsAllowed || notificationRefusals >= 2) return false;
    notificationQuestions++;
    notificationsAllowed = allowsNotifications;
    if (!allowsNotifications) notificationRefusals++;
    return true;
  }

  /** Moves time forward, stopping at every reminder and, unless the app is asleep, at every wake on the way. */
  function advanceTo(target: number) {
    for (;;) {
      const next = isAwake() ? [...wakes].sort((a, b) => a.at - b.at)[0] : undefined;
      const reminderAt = reminders.next();
      if (reminderAt <= target && reminderAt <= (next?.at ?? Infinity)) {
        moveTo(reminderAt);
        reminders.settle();
        continue;
      }
      if (!next || next.at > target) break;
      wakes.delete(next);
      moveTo(Math.max(time, next.at));
      next.listener();
      target = Math.max(target, time);
    }
    moveTo(target);
    if (!isLocked) ticks.call();
  }

  return {
    appVersion: '1.2.3',
    clock: {
      now: () => new Date(time),
      steady: () => steady,
      onTick: ticks.add,
      wakeAt(at, listener) {
        const wake = { at: at.getTime(), listener };
        wakes.add(wake);
        return () => void wakes.delete(wake);
      },
    },
    storage: {
      read: () => stored,
      write(text) {
        if (isStorageFull) throw new Error('database or disk is full');
        stored = text;
      },
    },
    appearance: { current: () => settings, onChange: appearanceChanges.add },
    sound: {
      play: (name: SoundName) => void heard.push(`${new Date(time).toTimeString().slice(0, 8)} ${name}`),
    },
    vibration: { vibrate: () => void vibrations++ },
    screen: {
      keepOn() {
        screenHolds++;
        return () => void screenHolds--;
      },
    },
    location: {
      async requestAccess() {
        locationRequests++;
        return (locationAllowed = allowsLocation);
      },
      watch(listener) {
        if (!locationAllowed) throw new Error('Android refuses location without access');
        return watchers.add(listener);
      },
    },
    notifications: {
      async requestAccess() {
        askAboutNotifications();
        return notificationsAllowed;
      },
      isAllowed: () => notificationsAllowed,
      async turnOn() {
        if (!askAboutNotifications()) notificationSettingsOpened++;
      },
    },
    reminders: { replaceAll: reminders.replaceAll, onOpen: reminderTaps.add },
    whileLocked: {
      start(options) {
        if (isLocked) throw new Error('Android only allows this while the app is on screen');
        if (options.usesLocation && !locationAllowed) throw new Error('Android refuses location without access');
        const started = (running = { ...options });
        beBusy(startingTakes + notifyingTakes);
        return {
          update(notification) {
            Object.assign(started, notification);
            beBusy(notifyingTakes);
          },
          stop: () => void (running = null),
        };
      },
    },
    backupFiles: {
      async save(name, text) {
        // One that can't be read back is there, but may not be whole
        if (savingEnds === 'saved' || savingEnds === 'unsure') files[name] = text;
        return savingEnds;
      },
      open: async () => opens,
      wasSaveCutOff() {
        const wasCutOff = saveWasCutOff;
        saveWasCutOff = false;
        return wasCutOff;
      },
    },
    files,
    whenSaving: (outcome) => void (savingEnds = outcome),
    whenOpening(chosen) {
      opens =
        chosen === 'cancelled' || chosen === 'tooLarge' || chosen === 'failed'
          ? { state: chosen }
          : { state: 'opened', text: chosen };
    },
    fillStorage: (isFull) => void (isStorageFull = isFull),

    heard,
    get vibrations() {
      return vibrations;
    },
    get locationRequests() {
      return locationRequests;
    },
    reminded: reminders.arrived,
    remindersOnShow: reminders.onShow,
    openReminder: () => reminderTaps.call(),
    restart(localTime) {
      wakes.clear();
      running = null;
      isLocked = false;
      reminders.clearOnShow();
      steady = 0;
      time = new Date(localTime).getTime();
      reminders.settle();
    },
    changeNotificationAccess: (isAllowed) => void (notificationsAllowed = isAllowed),
    get notificationQuestions() {
      return notificationQuestions;
    },
    get notificationSettingsOpened() {
      return notificationSettingsOpened;
    },
    notification() {
      if (!running || !notificationsAllowed) return null;
      const { title, clock } = running;
      if (!clock) return title;
      const milliseconds = 'endsAt' in clock ? clock.endsAt.getTime() - time : time - clock.since.getTime();
      const seconds = Math.round(milliseconds / 1000);
      return `${title} ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    },
    isScreenKeptOn: () => screenHolds > 0,
    isUsingLocation: () => watchers.count() > 0,

    moveClockTo: (localTime) => advanceTo(new Date(localTime).getTime()),
    changeClockTo(localTime) {
      const jump = new Date(localTime).getTime() - time;
      time += jump;
      wakes.forEach((wake) => (wake.at += jump)); // The real phone counts how long is left, too
      reminders.settle();
      ticks.call();
    },
    passTime: (seconds) => advanceTo(time + seconds * 1000),
    changeAppearance(changes) {
      settings = { ...settings, ...changes };
      appearanceChanges.call();
    },
    lock: () => void (isLocked = true),
    unlock() {
      isLocked = false;
      advanceTo(time); // Anything that was due while the app slept happens now, late
    },
    reportLocation(reading) {
      if (isAwake() && (!isLocked || running?.usesLocation)) watchers.call({ ...reading, time: new Date(time) });
    },
  };
}

function listeners<Value = void>() {
  const all = new Set<(value: Value) => void>();
  return {
    add(listener: (value: Value) => void) {
      all.add(listener);
      return () => void all.delete(listener);
    },
    call: (value: Value) => all.forEach((listener) => listener(value)),
    count: () => all.size,
  };
}
