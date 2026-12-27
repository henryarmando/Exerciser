import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Exercise } from '../exercises/exercise';
import { Icon } from '../look/Icon';
import { categoryTints, ink, useColors } from '../look/theme';
import { LARGEST_TEXT, Words } from '../look/Words';
import { outlineOf, type Target, type WorkoutItem } from '../plan/workout';

/** What the rows of a ReorderableList of Workout Items are made of. */

/** Rows need fixed heights, which grow with the phone's text size. */
export function useRowHeights() {
  const { fontScale } = useWindowDimensions();
  const textScale = Math.min(Math.max(fontScale, 1), LARGEST_TEXT);
  return { exercise: 80 * textScale, gap: 48 * textScale };
}

/**
 * One key for each Exercise and each gap between them, in order. Gaps without a Rest are
 * numbered, so moving any item only ever puts the same keys in another order.
 */
export function keysOf(items: WorkoutItem[]): string[] {
  const { exercises, gaps } = outlineOf(items);
  let empty = 0;
  return exercises.flatMap((exercise, index) => {
    if (index === gaps.length) return [String(exercise.id)];
    const rest = gaps[index];
    return [String(exercise.id), rest ? String(rest.id) : `gap ${empty++}`];
  });
}

interface ExerciseContentProps {
  exercise: Pick<Exercise, 'name' | 'category'>;
  target: Target;
  /** How often it Repeats, such as "Weekly", if it does. */
  repeats?: string;
}

export function ExerciseContent({ exercise, target, repeats }: ExerciseContentProps) {
  const colors = useColors();
  const { amountInCircle, setsAndWeight } = useAmounts();
  const { number, unit } = amountInCircle(target);
  return (
    <View style={styles.exercise}>
      <View style={[styles.circle, { backgroundColor: categoryTints[exercise.category] }]}>
        <Words size={sizeFor(number)} weight="bold" color={ink} maxFontSizeMultiplier={1} style={styles.number}>
          {number}
        </Words>
        <Words size={13} color={ink} maxFontSizeMultiplier={1} style={styles.unit}>
          {unit}
        </Words>
      </View>
      <View style={styles.words}>
        <Words size={22} weight="bold" numberOfLines={1} style={styles.name}>
          {exercise.name}
        </Words>
        <View style={styles.detail}>
          <Words size={16} color={colors.quietText} numberOfLines={1} style={styles.sets}>
            {setsAndWeight(target)}
          </Words>
          {repeats && (
            <View style={styles.repeats}>
              <Icon name="repeat" size={16} color={colors.quietText} />
              <Words size={15} color={colors.quietText} numberOfLines={1} style={styles.shrinks}>
                {repeats}
              </Words>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

/** Large, but always inside the circle. */
function sizeFor({ length }: string) {
  if (length <= 3) return 26;
  return length === 4 ? 22 : 17;
}

export function GapContent({ text, hasRest = false }: { text: string; hasRest?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.gap}>
      <View style={[styles.line, hasRest && { backgroundColor: colors.restLine }]} />
      <Words size={15} color={colors.quietText} numberOfLines={1}>
        {text}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  exercise: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  circle: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center' },
  number: { letterSpacing: -1, lineHeight: 28 },
  unit: { lineHeight: 15 },
  words: { flex: 1 },
  name: { letterSpacing: -0.4 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sets: { flexShrink: 0, maxWidth: '100%' },
  // Where both don't fit, this is cut short, and its icon still says that it Repeats
  repeats: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  shrinks: { flexShrink: 1 },
  gap: { flexDirection: 'row', alignItems: 'center', gap: 46, paddingLeft: 30 },
  line: { width: 6, height: 28, borderRadius: 3 },
});
