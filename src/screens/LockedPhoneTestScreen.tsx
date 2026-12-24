import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TabScreen } from '../look/TabScreen';
import { coral, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { Phone } from '../phone/Phone';
import { usePhone } from '../phone/PhoneContext';
import { startCountdown } from '../session/countdown';
import { DistanceMeter } from '../session/distance';

/**
 * TEMPORARY (ticket #3): proves on a real phone that timers, sounds and GPS work with the
 * screen locked. Remove it, and its button in Settings, once Sessions do the same job.
 */
export function LockedPhoneTestScreen({ onClose }: { onClose(): void }) {
  const phone = usePhone();
  const [test, setTest] = useState<Test | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [, redraw] = useState(0);
  const stopTest = useRef(() => {});
  const isStarting = useRef(false);

  // Leaving the screen ends the test.
  useEffect(() => () => stopTest.current(), []);
  useEffect(() => phone.clock.onTick(() => redraw((count) => count + 1)), [phone]);

  // Asking for access takes a moment, in which a second tap must not start a second test.
  async function start(kind: 'timer' | 'walk', begin: BeginTest) {
    if (isStarting.current) return;
    isStarting.current = true;
    try {
      await askAndBegin(kind, begin);
    } finally {
      isStarting.current = false;
    }
  }

  async function askAndBegin(kind: 'timer' | 'walk', begin: BeginTest) {
    setResults([]);
    if (kind === 'walk' && !(await phone.location.requestAccess())) {
      setResults(['Distance needs precise location access. Allow it in Android settings. Timers work without it.']);
      return;
    }
    const canNotify = await phone.whileLocked.requestNotificationAccess();
    const notes = canNotify ? [] : ['Notifications are off, so Android hides the one for this test.'];
    const stopRunning = phone.whileLocked.start({
      title: kind === 'timer' ? 'Timer running' : 'Measuring distance',
      text: 'Locked-phone test',
      usesLocation: kind === 'walk',
    });
    const allowScreenOff = phone.screen.keepOn();

    const finish = (lines: string[]) => {
      stopTest.current = () => {};
      begun.cancel();
      allowScreenOff();
      stopRunning();
      setTest(null);
      setResults([...lines, ...notes]);
    };
    const begun = begin(phone, finish);
    stopTest.current = () => finish(begun.summary());
    setTest(begun);
  }

  return (
    <TabScreen title="Locked phone" subtitle="A temporary test">
      <View style={styles.list}>
        {test ? (
          <>
            <Words size={64} weight="bold" style={styles.centered}>
              {test.reading()}
            </Words>
            <Words size={17} style={styles.centered}>
              {test.status()}
            </Words>
            <Button label="Stop test" primary onPress={() => stopTest.current()} />
          </>
        ) : (
          <>
            {results.map((line) => (
              <Words key={line} size={17} weight="semiBold" style={styles.line}>
                {line}
              </Words>
            ))}
            <Button label="Start 1-minute timer" primary onPress={() => start('timer', timer(1, 'workoutComplete'))} />
            <Button label="Start 20-minute timer" primary onPress={() => start('timer', timer(20, 'exerciseComplete'))} />
            <Button label="Start GPS walk" primary onPress={() => start('walk', walk)} />
            <Button label="Play countdown beep" onPress={() => phone.sound.play('countdown')} />
            <Button label="Play exercise complete" onPress={() => phone.sound.play('exerciseComplete')} />
            <Button label="Play workout complete" onPress={() => phone.sound.play('workoutComplete')} />
            <Button label="Back to Settings" onPress={onClose} />
          </>
        )}
      </View>
    </TabScreen>
  );
}

interface Test {
  /** The big number while the test runs. */
  reading(): string;
  status(): string;
  /** What to report if the test is stopped now. */
  summary(): string[];
  cancel(): void;
}

type BeginTest = (phone: Phone, finish: (results: string[]) => void) => Test;

const timer =
  (minutes: number, finalSound: 'exerciseComplete' | 'workoutComplete'): BeginTest =>
  (phone, finish) => {
    const endsAt = new Date(phone.clock.now().getTime() + minutes * 60_000);
    const beeps: string[] = [];
    const cancel = startCountdown(phone, {
      endsAt,
      finalSound,
      onBeep: (secondsLeft, lateBy) => beeps.push(`${secondsLeft} (${inSeconds(lateBy)} late)`),
      onEnd: (lateBy) =>
        finish([
          `The ${minutes}-minute timer ended at ${timeOfDay(phone.clock.now())}, ${inSeconds(lateBy)} late.`,
          `Beeps played: ${beeps.join(', ') || 'none'}.`,
        ]),
    });
    return {
      reading: () => minutesAndSeconds(Math.ceil((endsAt.getTime() - phone.clock.now().getTime()) / 1000)),
      status: () => `Ends at ${timeOfDay(endsAt)}. Lock the phone now.`,
      summary: () => ['Timer stopped before the end.'],
      cancel,
    };
  };

const walk: BeginTest = (phone) => {
  const startedAt = phone.clock.now();
  const meter = new DistanceMeter();
  const elapsed = () => Math.floor((phone.clock.now().getTime() - startedAt.getTime()) / 1000);
  return {
    reading: () => `${Math.round(meter.metres)} m`,
    status: () =>
      `${minutesAndSeconds(elapsed())}. ` +
      (meter.hasSignal(phone.clock.now())
        ? 'GPS signal is good. Lock the phone and walk.'
        : 'GPS signal is poor. Wait outside, with Location turned on.'),
    summary: () => [
      `Distance: ${Math.round(meter.metres)} m (${(meter.metres / 1609.344).toFixed(2)} miles) in ${minutesAndSeconds(elapsed())}.`,
      `GPS readings: ${meter.used} used, ${meter.dropped} dropped. Longest gap: ${Math.round(meter.longestGap)} s.`,
    ],
    cancel: phone.location.watch((reading) => meter.add(reading)),
  };
};

const twoDigits = (number: number) => String(number).padStart(2, '0');
const minutesAndSeconds = (seconds: number) =>
  `${Math.floor(Math.max(0, seconds) / 60)}:${twoDigits(Math.max(0, seconds) % 60)}`;
const timeOfDay = (time: Date) =>
  [time.getHours(), time.getMinutes(), time.getSeconds()].map(twoDigits).join(':');
const inSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(2)} s`;

function Button({ label, primary = false, onPress }: { label: string; primary?: boolean; onPress(): void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { backgroundColor: primary ? coral : colors.softGround }]}
    >
      <Words size={18} weight="bold" color={primary ? ink : colors.text}>
        {label}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, paddingTop: 12 },
  centered: { textAlign: 'center' },
  line: { lineHeight: 24 },
  button: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
