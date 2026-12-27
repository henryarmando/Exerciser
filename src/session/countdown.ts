import type { Clock, Sound } from '../phone/Phone';

const BEEPS = [3, 2, 1]; // Seconds before the end
/** A beep later than this would no longer mark the right second, so it is left out. */
const LATEST_BEEP = 500;
/** Starting a countdown takes the phone a moment, in which a beep due right at the start is still to come. */
const STARTING = 250;

interface CountdownOptions {
  endsAt: Date;
  /** How late the phone let each beep play, in milliseconds. */
  onBeep?(secondsLeft: number, lateBy: number): void;
  onEnd(lateBy: number): void;
}

/**
 * Beeps at 3, 2 and 1. What is heard at the end is up to `onEnd`. It reads the clock rather than
 * counting, so a phone that wakes it late never makes it drift. Returns a function that stops it.
 */
export function startCountdown(
  { clock, sound }: { clock: Pick<Clock, 'now' | 'wakeAt'>; sound: Sound },
  options: CountdownOptions,
) {
  const end = options.endsAt.getTime();
  let beepsAhead = BEEPS.filter((seconds) => end - seconds * 1000 >= clock.now().getTime() - STARTING);
  let cancelWake = waitForNext();

  function waitForNext() {
    return clock.wakeAt(new Date(end - (beepsAhead[0] ?? 0) * 1000), wake);
  }

  function wake() {
    const now = clock.now().getTime();
    if (now >= end) {
      options.onEnd(now - end);
      return;
    }
    const due = beepsAhead.filter((seconds) => end - seconds * 1000 <= now);
    beepsAhead = beepsAhead.filter((seconds) => !due.includes(seconds));
    cancelWake = waitForNext();

    const latest = due.at(-1);
    if (latest === undefined) return;
    const lateBy = now - (end - latest * 1000);
    if (lateBy > LATEST_BEEP) return;
    sound.play('countdown');
    options.onBeep?.(latest, lateBy);
  }

  return () => cancelWake();
}
