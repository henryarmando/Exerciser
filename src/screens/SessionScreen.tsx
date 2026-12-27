import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useContext } from 'react';
import { StyleSheet, View } from 'react-native';

import { onTimer, restLength } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useAppearance } from '../phone/PhoneContext';
import type { Target } from '../plan/workout';
import {
  isDistanceMissing, latestExercise, partAfter, reorderable, secondsLeft,
  sessionIn, type Part, type SessionExercise, type SessionInProgress,
} from '../session/session';
import { useRun, useSession, useSessionTime } from '../session/SessionContext';
import { distanceNote } from '../session/useResultInWords';
import { midSentence, nameOf, progressOf } from '../session/words';
import { SessionDone } from './SessionDone';
import { Dial, Heading, MainButton, Page, SmallButton, TightContext } from './SessionParts';

/** Guides the user through a Session. It goes on when they leave this screen. */
export function SessionScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Session'>) {
  const { session } = useSession();
  const { data } = useSavedData();
  const { timer } = useColors();
  const { darkMode } = useAppearance();
  const { day, slot } = route.params;
  const done = sessionIn(data.sessions, day, slot);
  const correct = (item: SessionExercise) => navigation.navigate('CorrectResult', { day, slot, itemId: item.id });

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
        done && <SessionDone session={done} onCorrect={correct} onClose={navigation.goBack} />
      )}
    </View>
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
      isFull={run !== null || (isMissing && (isHeld || part.kind === 'rest'))}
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

const LONGEST_ON_BUTTON = 20; // In letters, of an Exercise's name

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { textAlign: 'center' },
  runNote: { minHeight: 42, marginTop: 8, gap: 4 },
  missing: { marginTop: 8 },
  comingUp: { minHeight: 56, gap: 6 },
  // Always as high as two rows, which hold them all unless text is large. So the main button stays where it was.
  smallButtons: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: 10, minHeight: 122 },
});
