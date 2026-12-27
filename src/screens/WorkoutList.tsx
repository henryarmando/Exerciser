import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import { restInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { ReorderableList, type Row } from '../look/ReorderableList';
import type { Day } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import { ordersFor, outlineOf } from '../plan/workout';
import { ExerciseContent, GapContent, keysOf, useRowHeights } from './WorkoutRows';

/** A day's Workout, with everything needed to change it. */
export function WorkoutList({ day }: { day: Day }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const { workout, addRestAfter, reorder } = usePlan(day);
  const { find } = useExercises();
  const { targetInWords } = useAmounts();
  const heights = useRowHeights();
  const items = workout?.items ?? [];

  const rows: Row[] = [];
  const { exercises, gaps } = outlineOf(items);
  const keys = keysOf(items);
  exercises.forEach((item, index) => {
    const exercise = find(item.exerciseId);
    rows.push({
      key: keys[index * 2],
      label: `${exercise.name}, ${targetInWords(item.target)}`,
      hint: 'Opens it to change or remove',
      height: heights.exercise,
      handle: 'plain',
      content: <ExerciseContent exercise={exercise} target={item.target} />,
      onPress: () => navigate('ExerciseItem', { day, itemId: item.id }),
    });
    if (index === gaps.length) return;
    const rest = gaps[index];
    rows.push({
      key: keys[index * 2 + 1],
      height: heights.gap,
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

const styles = StyleSheet.create({
  buttons: { marginTop: 14, gap: 10 },
});
