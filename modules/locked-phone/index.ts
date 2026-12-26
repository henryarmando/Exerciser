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
};

declare class LockedPhoneModule extends NativeModule<Events> {
  startRunningLocked(title: string, text: string, withLocation: boolean, endsAt: number | null): void;
  stopRunningLocked(): void;
  wakeAfter(id: number, milliseconds: number): void;
  cancelWake(id: number): void;
  playSound(name: 'countdown' | 'exerciseComplete' | 'workoutComplete'): void;
  startLocation(): void;
  stopLocation(): void;
  keepScreenOn(on: boolean): void;
}

export const LockedPhone = requireNativeModule<LockedPhoneModule>('LockedPhone');
