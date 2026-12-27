import { Pressable, StyleSheet, View } from 'react-native';

import { onTimer } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import { GoalsReached } from '../goals/GoalsReached';
import { Celebration } from '../look/Celebration';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { hasFinishedExercise, hasResults, isFinished, type Session, type SessionExercise } from '../session/session';
import { useSession } from '../session/SessionContext';
import { useResultInWords } from '../session/useResultInWords';
import { countExercises } from '../session/words';
import { Dial, Heading, MainButton, Page } from './SessionParts';

interface SessionDoneProps {
  session: Session;
  onCorrect(item: SessionExercise): void;
  onClose(): void;
}

/** How a Session went, once it is over. */
export function SessionDone({ session, onCorrect, onClose }: SessionDoneProps) {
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
function WhatWasDone({ session, onCorrect }: Pick<SessionDoneProps, 'session' | 'onCorrect'>) {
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

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  results: { marginTop: 24, marginBottom: 16, gap: 10 },
  result: { minHeight: 64, borderRadius: 32, paddingHorizontal: 24, paddingVertical: 10, justifyContent: 'center' },
});
