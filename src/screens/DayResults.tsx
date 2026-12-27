import { Pressable, StyleSheet, View } from 'react-native';

import { categoryTints, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { setsFinished, type Session, type SessionExercise } from '../session/session';
import { useResultInWords } from '../session/useResultInWords';

interface DayResultsProps {
  session: Session;
  onCorrect(item: SessionExercise): void;
}

/** Every Exercise of a Session with its Result, each of which opens to be corrected. */
export function DayResults({ session, onCorrect }: DayResultsProps) {
  const colors = useColors();
  const reason = session.endedEarly?.reason;
  return (
    <>
      {reason && (
        <Words size={17} style={styles.note}>
          Reason: {reason}
        </Words>
      )}
      <Words size={15} color={colors.quietText} style={styles.note}>
        Tap an exercise to correct it
      </Words>
      {session.items.map(
        (item) =>
          item.kind === 'exercise' && (
            <ResultRow
              key={item.id}
              item={item}
              hint="Opens it to correct what you did"
              onPress={() => onCorrect(item)}
            />
          ),
      )}
    </>
  );
}

interface ResultRowProps {
  item: SessionExercise;
  /** What pressing it does, for a screen reader. */
  hint: string;
  onPress(): void;
}

export function ResultRow({ item, hint, onPress }: ResultRowProps) {
  const colors = useColors();
  const words = useResultInWords()(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${words}`}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.circle, { backgroundColor: categoryTints[item.category] }]}>
        <Words size={20} weight="bold" color={ink} maxFontSizeMultiplier={1}>
          {symbolFor(item)}
        </Words>
      </View>
      <View style={styles.words}>
        <Words size={20} weight="bold">
          {item.name}
        </Words>
        <Words size={16} color={colors.quietText}>
          {words}
        </Words>
      </View>
    </Pressable>
  );
}

/** Finished, how many Sets of how many, or none at all. The words beside it say the same. */
function symbolFor(item: SessionExercise) {
  if (item.result.sets.length === 0) return '–';
  const done = setsFinished(item.result);
  return done < item.target.sets ? `${done}/${item.target.sets}` : '✓';
}

const styles = StyleSheet.create({
  note: { marginTop: 6, marginLeft: 4, lineHeight: 23 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 6 },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
});
