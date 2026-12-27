import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { TabScreen } from '../look/TabScreen';
import { coral, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { LocationReading, Phone } from '../phone/Phone';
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
  const [recording, setRecording] = useState<string | null>(null);
  const [, redraw] = useState(0);
  const stopTest = useRef(() => {});
  const isStarting = useRef(false);

  // Leaving the screen ends the test.
  useEffect(() => () => stopTest.current(), []);
  useEffect(() => phone.clock.onTick(() => redraw((count) => count + 1)), [phone]);

  // Asking for access takes a moment, in which a second tap must not start a second test.
  async function start(begin: BeginTest, minutes?: number) {
    if (isStarting.current) return;
    isStarting.current = true;
    try {
      await askAndBegin(begin, minutes);
    } finally {
      isStarting.current = false;
    }
  }

  async function askAndBegin(begin: BeginTest, minutes?: number) {
    const usesLocation = minutes === undefined;
    setResults([]);
    setRecording(null);
    if (usesLocation && !(await phone.location.requestAccess())) {
      setResults(['Distance needs precise location access. Allow it in Android settings. Timers work without it.']);
      return;
    }
    const canNotify = await phone.whileLocked.requestNotificationAccess();
    const notes = canNotify ? [] : ['Notifications are off, so Android hides the one for this test.'];
    // Read before anything starts, so the notification and the timer agree
    const endsAt = new Date(phone.clock.now().getTime() + (minutes ?? 0) * 60_000);
    const running = phone.whileLocked.start({
      title: usesLocation ? 'Measuring distance' : 'Timer running',
      text: 'Locked-phone test',
      usesLocation,
      clock: usesLocation ? { since: phone.clock.now() } : { endsAt },
    });
    const allowScreenOff = phone.screen.keepOn();

    const finish = (lines: string[]) => {
      stopTest.current = () => {};
      begun.cancel();
      allowScreenOff();
      running.stop();
      setTest(null);
      setRecording(begun.recording?.() ?? null);
      setResults([...lines, ...notes]);
    };
    const begun = begin(phone, finish, endsAt, () => redraw((count) => count + 1));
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
            {recording && <Button label="Share walk recording" onPress={() => phone.shareText(recording)} />}
            <Button label="Start 1-minute timer" primary onPress={() => start(timer(1, 'workoutComplete'), 1)} />
            <Button label="Start 20-minute timer" primary onPress={() => start(timer(20, 'exerciseComplete'), 20)} />
            <Button label="Start GPS walk" primary onPress={() => start(walk)} />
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
  recording?(): string;
}

type BeginTest = (phone: Phone, finish: (results: string[]) => void, endsAt: Date, redraw: () => void) => Test;

const timer =
  (minutes: number, finalSound: 'exerciseComplete' | 'workoutComplete'): BeginTest =>
  (phone, finish, endsAt) => {
    const beeps: string[] = [];
    const cancel = startCountdown(phone, {
      endsAt,
      onBeep: (secondsLeft, lateBy) => beeps.push(`${secondsLeft} (${inSeconds(lateBy)} late)`),
      onEnd: (lateBy) => {
        phone.sound.play(finalSound);
        phone.vibration.vibrate();
        finish([
          `The ${minutes}-minute timer ended at ${timeOfDay(phone.clock.now())}, ${inSeconds(lateBy)} late.`,
          `Beeps played: ${beeps.join(', ') || 'none'}.`,
        ]);
      },
    });
    return {
      reading: () => minutesAndSeconds(Math.ceil((endsAt.getTime() - phone.clock.now().getTime()) / 1000)),
      status: () => `Ends at ${timeOfDay(endsAt)}. Lock the phone now.`,
      summary: () => ['Timer stopped before the end.'],
      cancel,
    };
  };

const walk: BeginTest = (phone, _finish, _endsAt, redraw) => {
  const startedAt = phone.clock.now();
  const meter = new DistanceMeter();
  const readings: LocationReading[] = [];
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
      gpsDetails(readings, meter.restarts),
    ],
    recording: () => describeWalk(readings),
    cancel: phone.location.watch((reading) => {
      readings.push(reading);
      meter.add(reading);
      redraw();
    }),
  };
};

/** For finding out why a distance is off: what the phone itself thought of its accuracy and speed. */
function gpsDetails(readings: LocationReading[], restarts: number) {
  const accuracies = readings.flatMap(({ accuracy }) => accuracy ?? []).sort((a, b) => a - b);
  const speeds = readings.flatMap(({ speed }) => speed ?? []);
  const slow = speeds.filter((speed) => speed < 0.5).length;
  const bySpeedAlone = readings.reduce((metres, { speed, time }, index) => {
    const seconds = index === 0 ? 0 : (time.getTime() - readings[index - 1].time.getTime()) / 1000;
    return metres + (speed ?? 0) * seconds;
  }, 0);
  return (
    `Details: accuracy usually ${Math.round(accuracies[Math.floor(accuracies.length / 2)] ?? 0)} m, ` +
    `${Math.round(bySpeedAlone)} m by speed alone, ${slow} of ${speeds.length} speeds near zero, ${restarts} restarts.`
  );
}

/**
 * Each reading as "seconds,east,north,accuracy,speed". Positions are metres from the first
 * reading, so the recording holds the shape of the walk but not where in the world it was.
 */
function describeWalk(readings: LocationReading[]) {
  const [first] = readings;
  if (!first) return 'No GPS readings.';
  const metresPerDegree = 111_195;
  const round = (number: number | null) => (number === null ? '' : String(Math.round(number * 10) / 10));
  return readings
    .map(({ time, latitude, longitude, accuracy, speed }) =>
      [
        (time.getTime() - first.time.getTime()) / 1000,
        (longitude - first.longitude) * metresPerDegree * Math.cos((first.latitude * Math.PI) / 180),
        (latitude - first.latitude) * metresPerDegree,
        accuracy,
        speed,
      ]
        .map(round)
        .join(','),
    )
    .join('\n');
}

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
