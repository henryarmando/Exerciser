import type { Clock } from '../phone/Phone';

/**
 * Starts at the phone's time, and then keeps its own pace, so a change to the phone's time
 * never cuts a timer short or makes it last for hours.
 */
export function steadyClock(clock: Pick<Clock, 'now' | 'steady' | 'wakeAt'>) {
  const offset = clock.now().getTime() - clock.steady();
  const now = () => new Date(clock.steady() + offset);
  /** The same moment by the phone's own clock, for Android to show. */
  const byPhone = (time: Date) => new Date(clock.now().getTime() + time.getTime() - now().getTime());
  /** The other way round: a moment by the phone's own clock, which it noted just now. */
  const fromPhone = (time: Date) => new Date(now().getTime() + time.getTime() - clock.now().getTime());
  return {
    now,
    byPhone,
    fromPhone,
    wakeAt: (time: Date, listener: () => void) => clock.wakeAt(byPhone(time), listener),
  };
}
