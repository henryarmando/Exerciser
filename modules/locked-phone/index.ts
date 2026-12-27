import { requireNativeModule, type NativeModule } from 'expo';

export interface NativeReading {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  time: number;
}

type Events = {
  onWake(event: { id: number }): void;
  onLocation(reading: NativeReading): void;
  onReminderOpened(): void;
};

declare class LockedPhoneModule extends NativeModule<Events> {
  /** Without a time for its clock, the notification shows none. */
  startRunningLocked(
    title: string,
    text: string,
    clockAt: number | null,
    countsDown: boolean,
    withLocation: boolean,
  ): void;
  updateRunningLocked(title: string, text: string, clockAt: number | null, countsDown: boolean): void;
  stopRunningLocked(): void;
  /** Milliseconds since the phone started, including while it slept. */
  elapsedRealtime(): number;
  wakeAfter(id: number, milliseconds: number): void;
  cancelWake(id: number): void;
  playSound(name: 'countdown' | 'exerciseComplete' | 'workoutComplete'): void;
  startLocation(): void;
  stopLocation(): void;
  keepScreenOn(on: boolean): void;
  /** Takes a list of `Reminder` as JSON. */
  replaceReminders(reminders: string): void;
  canShowReminders(): boolean;
  openNotificationSettings(): void;
  wereNotificationsRefusedOnce(): boolean;
}

export const LockedPhone = requireNativeModule<LockedPhoneModule>('LockedPhone');
