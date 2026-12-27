import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { onTimer } from '../amounts/amounts';
import type { WorkoutKey } from '../App';
import { Button } from '../look/Button';
import { FadingScroll } from '../look/FadingScroll';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useAppearance } from '../phone/PhoneContext';
import { secondsLeft, type SessionInProgress } from '../session/session';
import { useInterruptedSession } from '../session/SessionContext';
import { nameOf, progressOf } from '../session/words';

interface ResumeScreenProps {
  session: SessionInProgress;
  /** Told which Session it was just before it goes on or ends, and null if it couldn't go on. */
  onDecide(workout: WorkoutKey | null): void;
}

/** Takes the place of the whole app until the user says what to do with the Session it was closed on. */
export function ResumeScreen({ session, onDecide }: ResumeScreenProps) {
  const { carryOn, endInterrupted } = useInterruptedSession();
  const { timer } = useColors();
  const { darkMode } = useAppearance();
  const { top, bottom } = useSafeAreaInsets();
  const left = secondsLeft(session, 0); // It is paused, so the time now doesn't matter

  async function goOn() {
    onDecide({ day: session.day, slot: session.slot });
    if (!(await carryOn())) onDecide(null);
  }

  function end() {
    onDecide({ day: session.day, slot: session.slot });
    endInterrupted();
  }

  return (
    <View style={[styles.fill, { backgroundColor: timer.ground, paddingTop: top + 24, paddingBottom: bottom + 24 }]}>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      <FadingScroll ground={timer.ground} arrow={timer.text} contentContainerStyle={styles.content}>
        <Words accessibilityRole="header" size={40} weight="bold" color={timer.text} style={styles.title}>
          Carry on with your workout?
        </Words>
        <Words size={18} color={timer.text} style={styles.message}>
          The app closed before you finished. Everything you did is kept, and you can carry on until the end of today.
        </Words>
        <View style={[styles.place, { backgroundColor: timer.button }]}>
          <Words size={16} color={timer.buttonText}>
            Paused at
          </Words>
          <Words size={28} weight="bold" color={timer.buttonText}>
            {nameOf(session, session.part)}
          </Words>
          {left !== null && (
            <Words size={20} weight="semiBold" color={timer.buttonText}>
              {onTimer(Math.ceil(left))} left
            </Words>
          )}
          <Words size={16} color={timer.buttonText}>
            {progressOf(session)}
          </Words>
        </View>
      </FadingScroll>
      <View style={styles.buttons}>
        <Button label="Carry on" kind="main" onPress={goOn} />
        <Button label="End workout" onPress={end} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: 24 },
  content: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  title: { letterSpacing: -1.2, lineHeight: 46 },
  message: { marginTop: 12, lineHeight: 26 },
  place: { marginTop: 32, borderRadius: 34, padding: 26, gap: 4 },
  buttons: { gap: 14, paddingTop: 12 },
});
