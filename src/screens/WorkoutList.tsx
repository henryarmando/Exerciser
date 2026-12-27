import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { restInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import type { Exercise } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { ReorderableList, type Row } from '../look/ReorderableList';
import { categoryTints, ink, useColors } from '../look/theme';
import { LARGEST_TEXT, Words } from '../look/Words';
import type { Day } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import { ordersFor, outlineOf, type Target, type WorkoutItem } from '../plan/workout';

/** A day's Workout, with everything needed to change it. */
export function WorkoutList({ day }: { day: Day }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const { workout, addRestAfter, reorder } = usePlan(day);
  const { find } = useExercises();
  const { targetInWords } = useAmounts();
  const { fontScale } = useWindowDimensions();
  const items = workout?.items ?? [];
  const textScale = Math.min(Math.max(fontScale, 1), LARGEST_TEXT);

  const rows: Row[] = [];
  const { exercises, gaps } = outlineOf(items);
  const keys = keysOf(items);
  exercises.forEach((item, index) => {
    const exercise = find(item.exerciseId);
    rows.push({
      key: keys[index * 2],
      label: `${exercise.name}, ${targetInWords(item.target)}`,
      hint: 'Opens it to change or remove',
      height: 80 * textScale,
      handle: 'plain',
      content: <ExerciseContent exercise={exercise} target={item.target} />,
      onPress: () => navigate('ExerciseItem', { day, itemId: item.id }),
    });
    if (index === gaps.length) return;
    const rest = gaps[index];
    rows.push({
      key: keys[index * 2 + 1],
      height: 48 * textScale,
      ...(rest
        ? {
            label: `${restInWords(rest.seconds)}, after ${exercise.name}`,
            hint: 'Opens it to change or delete',
            handle: 'quiet',
            content: <GapContent text={restInWords(rest.seconds)} hasRest />,
            onPress: () => navigate('Rest', { day, itemId: rest.id }),
          }
        : {
            label: `Add rest after ${exercise.name}`,
            hint: '',
            handle: 'none',
            content: <GapContent text="+ Add rest" />,
            onPress: () => addRestAfter(item.id),
          }),
    });
  });

  return (
    <View accessibilityLabel="Workout">
      <ReorderableList
        rows={rows}
        ordersFor={(key) => ordersFor(items, Number(key)).map(keysOf)}
        onReorder={(key, place) => reorder(ordersFor(items, Number(key))[place])}
      />
      <View style={styles.buttons}>
        <Button label="Add exercise" onPress={() => navigate('ChooseExercise', { day })} />
        <Button
          label={workout?.time ? 'Change time' : 'Set a time'}
          onPress={() => navigate('WorkoutTime', { day })}
        />
      </View>
    </View>
  );
}

/**
 * One key for each Exercise and each gap between them, in order. Gaps without a Rest are
 * numbered, so moving any item only ever puts the same keys in another order.
 */
function keysOf(items: WorkoutItem[]): string[] {
  const { exercises, gaps } = outlineOf(items);
  let empty = 0;
  return exercises.flatMap((exercise, index) => {
    if (index === gaps.length) return [String(exercise.id)];
    const rest = gaps[index];
    return [String(exercise.id), rest ? String(rest.id) : `gap ${empty++}`];
  });
}

function ExerciseContent({ exercise, target }: { exercise: Exercise; target: Target }) {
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
        <Words size={16} color={colors.quietText} numberOfLines={1}>
          {setsAndWeight(target)}
        </Words>
      </View>
    </View>
  );
}

/** Large, but always inside the circle. */
function sizeFor({ length }: string) {
  if (length <= 3) return 26;
  return length === 4 ? 22 : 17;
}

function GapContent({ text, hasRest = false }: { text: string; hasRest?: boolean }) {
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
  gap: { flexDirection: 'row', alignItems: 'center', gap: 46, paddingLeft: 30 },
  line: { width: 6, height: 28, borderRadius: 3 },
  buttons: { marginTop: 14, gap: 10 },
});
