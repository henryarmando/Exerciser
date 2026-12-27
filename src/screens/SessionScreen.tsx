import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { onTimer, restLength } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { Arc } from '../look/Arc';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useAppearance } from '../phone/PhoneContext';
import type { Target } from '../plan/workout';
import { partAfter, secondsLeft, type Part, type Session, type SessionInProgress } from '../session/session';
import { useSession, useSessionTime } from '../session/SessionContext';
import { countExercises, nameOf, progressOf } from '../session/words';

/** Guides the user through a Session. It goes on when they leave this screen. */
export function SessionScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Session'>) {
  const { session } = useSession();
  const { data } = useSavedData();
  const { timer } = useColors();
  const { darkMode } = useAppearance();
  const { top, bottom } = useSafeAreaInsets();
  const edge = useIsShort() ? 16 : 32;
  const done = data.sessions[route.params.day];

  return (
    <View style={[styles.fill, { backgroundColor: timer.ground }]}>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: top + edge, paddingBottom: bottom + edge }]}>
        {session ? <InProgress session={session} /> : done && <Done session={done} onClose={navigation.goBack} />}
      </ScrollView>
    </View>
  );
}

/** A screen on which the buttons only fit if everything is closer together. */
function useIsShort() {
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return height - top - bottom < 720;
}

function InProgress({ session }: { session: SessionInProgress }) {
  const { completeSet, pause, resume } = useSession();
  const now = useSessionTime();
  const { items, part, pausedAt } = session;
  const isPaused = pausedAt !== null;
  const item = part.kind === 'countdown' ? null : items[part.item];
  const left = secondsLeft(session, now);
  const isLastSet = item?.kind === 'exercise' && part.kind === 'exercise' && part.set + 1 === item.target.sets;

  return (
    <>
      <Heading title={nameOf(session, part)} subtitle={progressOf(session)} />
      {left !== null ? (
        <TimerDial part={part} left={left} isPaused={isPaused} />
      ) : (
        item?.kind === 'exercise' && <AmountDial target={item.target} isPaused={isPaused} />
      )}
      <ComingUp session={session} />
      <View style={styles.buttons}>
        {isPaused ? (
          <MainButton label="Resume" onPress={resume} />
        ) : left === null ? (
          <MainButton label={isLastSet ? 'Complete exercise' : 'Complete set'} onPress={completeSet} />
        ) : (
          <MainButton label="Pause" onPress={pause} />
        )}
        <View style={styles.smallButtons}>
          {left === null && !isPaused && <SmallButton label="Pause" onPress={pause} />}
        </View>
      </View>
    </>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  const { timer } = useColors();
  return (
    <View accessibilityLiveRegion="polite" style={styles.heading}>
      <Words
        accessibilityRole="header"
        size={36}
        weight="bold"
        color={timer.text}
        numberOfLines={2}
        style={[styles.centered, styles.title]}
      >
        {title}
      </Words>
      <Words size={17} color={timer.text} style={styles.centered}>
        {subtitle}
      </Words>
    </View>
  );
}

function TimerDial({ part, left, isPaused }: { part: Part; left: number; isPaused: boolean }) {
  const { amountInWords } = useAmounts();
  const total = part.seconds!;
  const seconds = Math.ceil(left);
  return (
    <Dial
      left={left / total}
      secondsLeft={isPaused ? null : left}
      digits={part.kind === 'countdown' ? String(seconds) : onTimer(seconds)}
      spoken={`${amountInWords({ type: 'time', amount: seconds }) || '0 seconds'} left`}
      caption={isPaused ? 'Paused' : part.kind === 'countdown' ? 'Starting soon' : `left of ${onTimer(total)}`}
    />
  );
}

function AmountDial({ target, isPaused }: { target: Target; isPaused: boolean }) {
  const { amountInCircle, amountInWords, weightInWords } = useAmounts();
  const { number, unit } = amountInCircle(target);
  const { weight } = target;
  return (
    <Dial
      left={1}
      secondsLeft={null}
      digits={number}
      spoken={amountInWords(target)}
      caption={isPaused ? 'Paused' : weight === null ? unit : `${unit} with ${weightInWords(weight)}`}
    />
  );
}

interface DialProps {
  left: number;
  secondsLeft: number | null;
  digits: string;
  /** The digits for a screen reader. */
  spoken: string;
  caption: string;
}

function Dial({ left, secondsLeft, digits, spoken, caption }: DialProps) {
  const isShort = useIsShort();
  const { timer } = useColors();
  return (
    <View style={[styles.dial, { marginTop: isShort ? 20 : 54 }]}>
      <Arc left={left} secondsLeft={secondsLeft} />
      <Words
        accessibilityLabel={spoken}
        size={digits.length <= 4 ? 104 : digits.length === 5 ? 84 : 62}
        weight="bold"
        color={timer.text}
        maxFontSizeMultiplier={1}
        style={[styles.centered, styles.digits, digits.includes(':') && styles.steady]}
      >
        {digits}
      </Words>
      <Words size={18} color={timer.text} accessibilityLiveRegion="polite" style={styles.centered}>
        {caption}
      </Words>
    </View>
  );
}

/** What comes next, and what follows it. */
function ComingUp({ session }: { session: SessionInProgress }) {
  const { targetInPhrase } = useAmounts();
  const { timer } = useColors();
  const isShort = useIsShort();
  const next = partAfter(session, session.part);
  const afterNext = next && partAfter(session, next);

  /** "rest for 60 seconds", "squats, 3 sets of 15", "set 2 of 3" */
  function inPhrase(part: Part) {
    const item = part.kind === 'exercise' ? session.items[part.item] : null;
    if (part.kind !== 'exercise' || item?.kind !== 'exercise') return `rest for ${restLength(part.seconds!)}`;
    if (part.set > 0) return `set ${part.set + 1} of ${item.target.sets}`;
    return `${midSentence(item.name)}, ${targetInPhrase(item.target)}`;
  }

  return (
    <View style={[styles.comingUp, { marginTop: isShort ? 20 : 48 }]}>
      <Words size={20} weight="semiBold" color={timer.text} style={styles.centered}>
        {next ? `Next: ${inPhrase(next)}` : 'Then you are done'}
      </Words>
      {afterNext && (
        <Words size={16} color={timer.text} style={styles.centered}>
          Then {inPhrase(afterNext)}
        </Words>
      )}
    </View>
  );
}

/** "Sit-ups" becomes "sit-ups", but "TRX rows" stays as it is. */
const midSentence = (name: string) =>
  /^[A-Z][A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);

function Done({ session, onClose }: { session: Session; onClose(): void }) {
  const { amountInWords } = useAmounts();
  return (
    <>
      <Heading title="Workout complete" subtitle={`${countExercises(session.items)} done`} />
      <Dial
        left={1}
        secondsLeft={null}
        digits={onTimer(session.duration)}
        spoken={amountInWords({ type: 'time', amount: session.duration })}
        caption="workout time"
      />
      <View style={styles.buttons}>
        <MainButton label="Done" onPress={onClose} />
        <View style={styles.smallButtons} />
      </View>
    </>
  );
}

function MainButton({ label, onPress }: { label: string; onPress(): void }) {
  const { timer } = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.main, { backgroundColor: timer.mainButton, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={28} weight="bold" color={timer.mainButtonText} style={styles.centered}>
        {label}
      </Words>
    </Pressable>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress(): void }) {
  const { timer } = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.small, { backgroundColor: timer.button, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={18} weight="bold" color={timer.buttonText}>
        {label}
      </Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24 },
  centered: { textAlign: 'center' },
  heading: { gap: 2 },
  title: { letterSpacing: -1 },
  dial: { alignItems: 'center' },
  digits: { marginTop: -78, lineHeight: 114, letterSpacing: -5 },
  steady: { fontVariant: ['tabular-nums'] }, // So they don't shift about as they count
  comingUp: { minHeight: 56, gap: 6 },
  buttons: { marginVertical: 'auto', paddingTop: 20, gap: 20 },
  main: { minHeight: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  // Keeps its place when empty, so the main button never moves. Three fit side by side, and more wrap.
  smallButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, minHeight: 56 },
  small: { flexGrow: 1, minWidth: 104, minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
