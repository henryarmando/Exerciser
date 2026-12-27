import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { onTimer, restLength } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { GoalsReached } from '../goals/GoalsReached';
import { Arc } from '../look/Arc';
import { Celebration } from '../look/Celebration';
import { FadingScroll } from '../look/FadingScroll';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useAppearance } from '../phone/PhoneContext';
import type { Target } from '../plan/workout';
import {
  hasFinishedExercise, hasResults, isDistanceMissing, isFinished, latestExercise, partAfter, reorderable, secondsLeft,
  type Part, type Session, type SessionExercise, type SessionInProgress,
} from '../session/session';
import { useRun, useSession, useSessionTime } from '../session/SessionContext';
import { distanceNote, useResultInWords } from '../session/useResultInWords';
import { countExercises, midSentence, nameOf, progressOf } from '../session/words';

/** Guides the user through a Session. It goes on when they leave this screen. */
export function SessionScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Session'>) {
  const { session } = useSession();
  const { data } = useSavedData();
  const { timer } = useColors();
  const { darkMode } = useAppearance();
  const { day } = route.params;
  const done = data.sessions[day];
  const correct = (item: SessionExercise) => navigation.navigate('CorrectResult', { day, itemId: item.id });

  return (
    <View style={[styles.fill, { backgroundColor: timer.ground }]}>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      {session ? (
        <InProgress
          session={session}
          onReorder={() => navigation.navigate('Reorder')}
          onCorrect={correct}
          onEndEarly={() => navigation.navigate('EndEarly')}
        />
      ) : (
        done && <Done session={done} onCorrect={correct} onClose={navigation.goBack} />
      )}
    </View>
  );
}

/** Whether there is little room for everything, so that it has to be closer together. */
const TightContext = createContext(false);

interface PageProps {
  /** Stays in reach while the rest scrolls. */
  footer: ReactNode;
  /** With more on it than usual, a screen needs to be taller to have room for it. */
  isFull?: boolean;
  children: ReactNode;
}

function Page({ footer, isFull = false, children }: PageProps) {
  const { height: screenHeight } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { timer } = useColors();
  const isTight = isFull || screenHeight - top - bottom < 780;
  return (
    <TightContext.Provider value={isTight}>
      <FadingScroll
        ground={timer.ground}
        arrow={timer.text}
        contentContainerStyle={[styles.content, { paddingTop: top + (isTight ? 16 : 32) }]}
      >
        {children}
      </FadingScroll>
      <View style={[styles.footer, { gap: isTight ? 12 : 20, paddingBottom: bottom + (isTight ? 16 : 32) }]}>{footer}</View>
    </TightContext.Provider>
  );
}

interface InProgressProps {
  session: SessionInProgress;
  onReorder(): void;
  onCorrect(item: SessionExercise): void;
  onEndEarly(): void;
}

function InProgress({ session, onReorder, onCorrect, onEndEarly }: InProgressProps) {
  const { completeSet, skip, addToRest, ready, pause, resume, unlessDoubleTap, unlessJustMoved } = useSession();
  const now = useSessionTime();
  const { timer } = useColors();
  const { items, part, pausedAt } = session;
  const isPaused = pausedAt !== null;
  const item = part.kind === 'countdown' ? null : items[part.item];
  const left = secondsLeft(session, now);
  const isLastSet = item?.kind === 'exercise' && part.kind === 'exercise' && part.set + 1 === item.target.sets;
  const latest = latestExercise(session);
  const isHeld = part.kind === 'held';
  const run = part.kind === 'exercise' && item?.kind === 'exercise' && item.gps ? item : null;
  const isMissing = latest !== undefined && isDistanceMissing(latest.result);
  const restIsNext = isHeld && partAfter(session, part)?.kind === 'rest';

  return (
    <Page
      isFull={run !== null}
      footer={
        <>
          {isPaused ? (
            <MainButton label="Resume" onPress={unlessDoubleTap(resume)} />
          ) : isHeld ? (
            <MainButton label="I'm ready" onPress={unlessJustMoved(() => ready(session))} />
          ) : left === null ? (
            <MainButton
              label={isLastSet ? 'Complete exercise' : 'Complete set'}
              onPress={unlessJustMoved(() => completeSet(session))}
            />
          ) : (
            <MainButton label="Pause" onPress={unlessDoubleTap(pause)} />
          )}
          <View style={styles.smallButtons}>
            {left === null && !isPaused && <SmallButton label="Pause" onPress={unlessDoubleTap(pause)} />}
            {part.kind === 'rest' && <SmallButton label="+15 s" spoken="Add 15 seconds" onPress={addToRest} />}
            {part.kind !== 'countdown' && (!isHeld || restIsNext) && (
              <SmallButton
                label={part.kind === 'rest' || isHeld ? 'Skip rest' : 'Skip'}
                onPress={unlessJustMoved(() => skip(session))}
              />
            )}
            <SmallButton label="End early" onPress={onEndEarly} />
            {reorderable(session).length > 1 && <SmallButton label="Reorder" onPress={onReorder} />}
            {latest && (
              <SmallButton
                label={
                  isMissing
                    ? 'Add distance'
                    : latest.name.length > LONGEST_ON_BUTTON
                      ? 'Correct last exercise'
                      : `Correct ${midSentence(latest.name)}`
                }
                spoken={`${isMissing ? 'Add the distance of' : 'Correct'} ${midSentence(latest.name)}`}
                onPress={() => onCorrect(latest)}
              />
            )}
          </View>
        </>
      }
    >
      <Heading title={nameOf(session, part)} subtitle={progressOf(session)} />
      {isHeld && item?.kind === 'exercise' ? (
        <ResultDial item={item} isPaused={isPaused} />
      ) : run?.target.type === 'distance' ? (
        <RunDial target={run.target.amount} elapsed={((pausedAt ?? now) - session.partStartedAt) / 1000} left={left} isPaused={isPaused} />
      ) : left !== null ? (
        <TimerDial part={part} left={left} isPaused={isPaused} />
      ) : (
        item?.kind === 'exercise' && <AmountDial target={item.target} isPaused={isPaused} />
      )}
      {run && <RunNote run={run} isPaused={isPaused} />}
      {part.kind === 'rest' && isMissing && (
        <Words size={16} weight="semiBold" color={timer.text} style={[styles.centered, styles.missing]}>
          {distanceNote(latest.result)}
        </Words>
      )}
      <ComingUp session={session} />
    </Page>
  );
}

function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  const { timer } = useColors();
  return (
    <View accessibilityLiveRegion="polite" style={styles.heading}>
      <Words
        accessibilityRole="header"
        size={title.length <= 16 ? 36 : title.length <= 32 ? 28 : 22}
        weight="bold"
        color={timer.text}
        maxFontSizeMultiplier={LARGE_ENOUGH}
        style={[styles.centered, styles.title]}
      >
        {title}
      </Words>
      <Words size={17} color={timer.text} maxFontSizeMultiplier={1.5} style={styles.centered}>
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
      isTiming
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

interface RunDialProps {
  /** In metres. */
  target: number;
  /** In seconds. */
  elapsed: number;
  /** Seconds left of the final countdown, once the Target is reached. */
  left: number | null;
  isPaused: boolean;
}

function RunDial({ target, elapsed, left, isPaused }: RunDialProps) {
  const { amountInCircle, distanceSoFar, distanceToGo } = useAmounts();
  const { covered, signal } = useRun();
  // Without a measurement there is only the Target to show
  if (signal === 'none') {
    const { number, unit } = amountInCircle({ type: 'distance', amount: target });
    return (
      <Dial
        left={1}
        secondsLeft={null}
        isTiming
        digits={number}
        spoken={`${number} ${unit} to do`}
        caption={isPaused ? 'Paused' : `${unit}, ${onTimer(Math.floor(elapsed))} so far`}
      />
    );
  }
  const soFar = distanceSoFar(covered);
  const [number, unit] = soFar.split(' ');
  const toGo = left === null ? `${distanceToGo(target, covered)} to go` : `Done in ${Math.ceil(left)}`;
  return (
    <Dial
      left={Math.max(0, 1 - covered / target)}
      secondsLeft={null}
      digits={number}
      isTiming
      spoken={`${soFar} covered`}
      caption={isPaused ? 'Paused' : `${unit} in ${onTimer(Math.floor(elapsed))}`}
      detail={toGo}
    />
  );
}

/** How a run went, while the Session waits for the user to come back from it. */
function ResultDial({ item, isPaused }: { item: SessionExercise; isPaused: boolean }) {
  const { amountInCircle, amountInWords } = useAmounts();
  const { distance, time } = item.result.sets.at(-1) ?? {};
  const type = distance ? 'distance' : 'time';
  const amount = distance ?? time ?? 0;
  const { number, unit } = amountInCircle({ type, amount });
  return (
    <Dial
      left={0}
      secondsLeft={null}
      digits={number}
      spoken={amountInWords({ type, amount }) || 'Nothing done'}
      caption={isPaused ? 'Paused' : distance && time ? `${unit} in ${onTimer(time)}` : unit}
      detail={distanceNote(item.result)}
    />
  );
}

/** What the user should know about how a run is measured, and how far a timed one is. Keeps its place when empty. */
function RunNote({ run, isPaused }: { run: SessionExercise; isPaused: boolean }) {
  const { distanceSoFar } = useAmounts();
  const { covered, signal } = useRun();
  const { timer } = useColors();
  const isTimed = run.target.type === 'time';
  const notes = {
    none: isTimed
      ? "Distance isn't measured, because Exerciser can't use your location."
      : "Distance isn't measured, because Exerciser can't use your location. Tap the button when you're done.",
    searching: "Finding GPS. Distance counts once it's found. Be outside, with Location on.",
    poor: 'GPS signal is poor, so your distance may be off. You can correct it afterwards.',
    good: '',
  };
  return (
    <View style={styles.runNote}>
      {isTimed && signal !== 'none' && (
        <Words size={24} weight="bold" color={timer.text} style={styles.centered}>
          {distanceSoFar(covered)} so far
        </Words>
      )}
      <Words size={16} weight="semiBold" color={timer.text} accessibilityLiveRegion="polite" style={styles.centered}>
        {isPaused ? '' : notes[signal]}
      </Words>
    </View>
  );
}

interface DialProps {
  left: number;
  secondsLeft: number | null;
  digits: string;
  /** The digits for a screen reader. */
  spoken: string;
  caption: string;
  /** A second line under the caption. */
  detail?: string | null;
  /** The digits or the caption change every second, which would be too much to announce. */
  isTiming?: boolean;
  /** Sits behind, around the middle of the arc. */
  decoration?: ReactNode;
}

function Dial({ left, secondsLeft, digits, spoken, caption, detail, isTiming = false, decoration }: DialProps) {
  const isTight = useContext(TightContext);
  const scale = isTight ? 0.84 : 1;
  const size = digits.length <= 4 ? 104 : digits.length === 5 ? 84 : 62;
  const { timer } = useColors();
  return (
    <View style={[styles.dial, { marginTop: isTight ? 20 : 54 }]}>
      <View style={[styles.arcMiddle, { top: ARC_ENDS * scale, transform: [{ scale }] }]}>{decoration}</View>
      <Arc left={left} secondsLeft={secondsLeft} scale={scale} />
      <Words
        accessibilityLabel={spoken}
        accessibilityRole={isTiming ? 'timer' : undefined}
        size={size * scale}
        weight="bold"
        color={timer.text}
        maxFontSizeMultiplier={1}
        style={[
          styles.centered,
          styles.digits,
          { marginTop: -78 * scale, lineHeight: 114 * scale },
          isTiming && digits.includes(':') && styles.steady,
        ]}
      >
        {digits}
      </Words>
      <Words
        size={18}
        color={timer.text}
        accessibilityLiveRegion={isTiming && secondsLeft === null && caption !== 'Paused' ? 'none' : 'polite'}
        style={styles.centered}
      >
        {caption}
      </Words>
      {detail && (
        <Words size={20} weight="semiBold" color={timer.text} style={[styles.centered, styles.detail]}>
          {detail}
        </Words>
      )}
    </View>
  );
}

/** What comes next, and what follows it. */
function ComingUp({ session }: { session: SessionInProgress }) {
  const { targetInPhrase } = useAmounts();
  const { timer } = useColors();
  const isTight = useContext(TightContext);
  // The wait after a run is no surprise, so say what comes after it
  const upcoming = partAfter(session, session.part);
  const next = upcoming?.kind === 'held' ? partAfter(session, upcoming) : upcoming;
  const afterNext = next && partAfter(session, next);

  /** "rest for 60 seconds", "squats, 3 sets of 15", "set 2 of 3" */
  function inPhrase(part: Part) {
    const item = part.kind === 'exercise' ? session.items[part.item] : null;
    if (part.kind !== 'exercise' || item?.kind !== 'exercise') return `rest for ${restLength(part.seconds!)}`;
    if (part.set > 0) return `set ${part.set + 1} of ${item.target.sets}`;
    return `${midSentence(item.name)}, ${targetInPhrase(item.target)}`;
  }

  return (
    <View style={[styles.comingUp, { marginTop: isTight ? 16 : 48 }]}>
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

interface DoneProps {
  session: Session;
  onCorrect(item: SessionExercise): void;
  onClose(): void;
}

function Done({ session, onCorrect, onClose }: DoneProps) {
  const { amountInWords } = useAmounts();
  const { unlessJustMoved } = useSession();
  const { items, duration, endedEarly } = session;
  const isCelebrated = !endedEarly && hasFinishedExercise(session);
  function inWords() {
    if (!hasResults(session)) return { title: 'Maybe another time', subtitle: 'Nothing was done, and that is fine' };
    const finished = items.filter(isFinished).length;
    const isAll = items.every((item) => item.kind === 'rest' || isFinished(item));
    const subtitle = `${isAll ? '' : `${finished} of `}${countExercises(items)} done`;
    if (endedEarly) return { title: 'Good call', subtitle: `Ended early, ${subtitle}` };
    return { title: isCelebrated ? 'Workout complete' : 'Workout over', subtitle };
  }

  return (
    <Page footer={<MainButton label="Done" onPress={unlessJustMoved(onClose)} />}>
      <Heading {...inWords()} />
      <Dial
        left={isCelebrated ? 1 : 0}
        secondsLeft={null}
        digits={onTimer(duration)}
        spoken={amountInWords({ type: 'time', amount: duration }) || '0 seconds'}
        caption="workout time"
        decoration={isCelebrated && <Celebration />}
      />
      <GoalsReached />
      <WhatWasDone session={session} onCorrect={onCorrect} />
    </Page>
  );
}

/** Every Exercise with its Result. Each opens to be corrected. */
function WhatWasDone({ session, onCorrect }: Pick<DoneProps, 'session' | 'onCorrect'>) {
  const resultInWords = useResultInWords();
  const { timer } = useColors();

  return (
    <View style={styles.results}>
      <Words size={16} color={timer.text} style={styles.centered}>
        Tap an exercise to correct it
      </Words>
      {session.items.map(
        (item) =>
          item.kind === 'exercise' && (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${resultInWords(item)}`}
              accessibilityHint="Opens it to correct what you did"
              onPress={() => onCorrect(item)}
              style={({ pressed }) => [styles.result, { backgroundColor: timer.button, opacity: pressed ? 0.7 : 1 }]}
            >
              <Words size={18} weight="bold" color={timer.buttonText}>
                {item.name}
              </Words>
              <Words size={16} color={timer.buttonText}>
                {resultInWords(item)}
              </Words>
            </Pressable>
          ),
      )}
    </View>
  );
}

interface ButtonProps {
  label: string;
  /** For a screen reader, if the label is too short to be clear. */
  spoken?: string;
  onPress(): void;
}

function MainButton({ label, onPress }: ButtonProps) {
  const { timer } = useColors();
  const isTight = useContext(TightContext);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.main, isTight && styles.tightMain, { backgroundColor: timer.mainButton, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={28} weight="bold" color={timer.mainButtonText} maxFontSizeMultiplier={1.1} style={styles.centered}>
        {label}
      </Words>
    </Pressable>
  );
}

function SmallButton({ label, spoken, onPress }: ButtonProps) {
  const { timer } = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [styles.small, { backgroundColor: timer.button, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={18} weight="bold" color={timer.buttonText} maxFontSizeMultiplier={LARGE_ENOUGH} numberOfLines={1}>
        {label}
      </Words>
    </Pressable>
  );
}

/** Text that is large already grows less here, because the time left must stay in sight above the buttons. */
const LARGE_ENOUGH = 1.3;
const LONGEST_ON_BUTTON = 20; // In letters, of an Exercise's name
const ARC_ENDS = 165; // How far from its top the arc's ends are

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 8 },
  centered: { textAlign: 'center' },
  heading: { gap: 2 },
  title: { letterSpacing: -1 },
  dial: { alignItems: 'center' },
  digits: { letterSpacing: -5 },
  steady: { fontVariant: ['tabular-nums'] }, // So they don't shift about as they count
  arcMiddle: { position: 'absolute', left: 0, right: 0 },
  detail: { marginTop: 6 },
  runNote: { minHeight: 42, marginTop: 8, gap: 4 },
  missing: { marginTop: 8 },
  comingUp: { minHeight: 56, gap: 6 },
  results: { marginTop: 24, marginBottom: 16, gap: 10 },
  result: { minHeight: 64, borderRadius: 32, paddingHorizontal: 24, paddingVertical: 10, justifyContent: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 12 },
  tightMain: { minHeight: 76, borderRadius: 38 },
  main: { minHeight: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  // Always as high as two rows, which hold them all unless text is large. So the main button stays where it was.
  smallButtons: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: 10, minHeight: 122 },
  small: { flexGrow: 1, minWidth: 92, maxWidth: '100%', minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
