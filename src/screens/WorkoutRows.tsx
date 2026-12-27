import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Exercise } from '../exercises/exercise';
import { Icon } from '../look/Icon';
import { categoryTints, ink, useColors } from '../look/theme';
import { linesOf, scaledSize, Words } from '../look/Words';
import { outlineOf, type Target, type WorkoutItem } from '../plan/workout';

/** What the rows of a ReorderableList of Workout Items are made of. */

const NAME = 22;
const LONG_NAME = 18;
const DETAIL = 16;
const GAP_TEXT = 15;
const LINE = 1.3; // The height of a line, compared to its text
/** What a row has beside its words: the screen's edges, the circle and the handle. */
const BESIDE_WORDS = 48 + 82 + 48;

/**
 * Rows need fixed heights, which follow from their words and the phone's text size. A name is never
 * cut short: one that doesn't fit on a line is a little smaller, on as many lines as it needs.
 */
export function useRowSizes() {
  const { fontScale, width } = useWindowDimensions();
  return useMemo(() => {
    const room = width - BESIDE_WORDS;
    const drawn = (size: number) => scaledSize(size, fontScale);

    function nameIn(name: string) {
      const isShort = linesOf(name, drawn(NAME), room) === 1;
      const size = isShort ? NAME : LONG_NAME;
      return { size, lines: linesOf(name, drawn(size), room) };
    }

    return {
      name: nameIn,
      exercise(name: string) {
        const { size, lines } = nameIn(name);
        return Math.max(80, (lines * drawn(size) + drawn(DETAIL)) * LINE + 18);
      },
      gap: (text: string) => Math.max(48, linesOf(text, drawn(GAP_TEXT), room) * drawn(GAP_TEXT) * LINE + 14),
    };
  }, [fontScale, width]);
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
  const name = useRowSizes().name(exercise.name);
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
        <Words size={name.size} weight="bold" style={styles.name}>
          {exercise.name}
        </Words>
        <View style={styles.detail}>
          <Words size={DETAIL} color={colors.quietText} numberOfLines={1} style={styles.sets}>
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
      <Words size={GAP_TEXT} color={colors.quietText} style={styles.gapText}>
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
  gapText: { flex: 1 },
  line: { width: 6, height: 28, borderRadius: 3 },
});
