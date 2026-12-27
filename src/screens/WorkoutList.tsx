import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { restInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { ReorderableList, type Row } from '../look/ReorderableList';
import type { Day } from '../plan/day';
import { everyLabels } from '../plan/repeat';
import { usePlan } from '../plan/usePlan';
import { ordersFor, outlineOf, type WorkoutItem } from '../plan/workout';
import { ExerciseContent, GapContent, keysOf, useRowSizes } from './WorkoutRows';

interface WorkoutListProps {
  day: Day;
  slot: number;
  /** Called just before the order or the Rests change here, without a form of their own. */
  onArrange(): void;
  /** Starts another Workout for the same day. */
  onAddAnother(): void;
}

/** One of a day's Workouts, with everything needed to change it. */
export function WorkoutList({ day, slot, onArrange, onAddAnother }: WorkoutListProps) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const plan = usePlan(day, slot);
  const { workout, repeatOf } = plan;
  const { exercises, find } = useExercises();
  const { targetInWords } = useAmounts();
  const sizes = useRowSizes();
  const items = workout?.items ?? NOTHING;
  // What pressing a row does is always the latest, though the rows stay the same until they look different
  const latest = useRef({ plan, onArrange, navigate, find });
  latest.current = { plan, onArrange, navigate, find };

  const rows = useMemo(() => {
    const rows: Row[] = [];
    const { exercises: planned, gaps } = outlineOf(items);
    const keys = keysOf(items);
    planned.forEach((item, index) => {
      const exercise = latest.current.find(item.exerciseId);
      const repeat = repeatOf(item.id);
      const repeats = repeat && everyLabels[repeat.every];
      rows.push({
        key: keys[index * 2],
        label: `${exercise.name}, ${targetInWords(item.target)}${repeats ? `, repeats ${repeats.toLowerCase()}` : ''}`,
        hint: 'Opens it to change or remove',
        height: sizes.exercise(exercise.name),
        handle: 'plain',
        content: <ExerciseContent exercise={exercise} target={item.target} repeats={repeats} />,
        onPress: () => latest.current.navigate('ExerciseItem', { day, slot, itemId: item.id }),
      });
      if (index === gaps.length) return;
      const rest = gaps[index];
      const text = rest ? restInWords(rest.seconds) : '+ Add rest';
      rows.push({
        key: keys[index * 2 + 1],
        height: sizes.gap(text),
        content: <GapContent text={text} hasRest={rest !== null} />,
        ...(rest
          ? {
              label: `${text}, after ${exercise.name}`,
              hint: 'Opens it to change or delete',
              handle: 'quiet',
              onPress: () => latest.current.navigate('Rest', { day, slot, itemId: rest.id }),
            }
          : {
              label: `Add rest after ${exercise.name}`,
              hint: '',
              handle: 'none',
              onPress: () => {
                latest.current.onArrange();
                latest.current.plan.addRestAfter(item.id);
              },
            }),
      });
    });
    return rows;
  }, [items, exercises, repeatOf, targetInWords, sizes, day, slot]);

  return (
    <View accessibilityLabel="Workout">
      <ReorderableList
        rows={rows}
        ordersFor={useCallback((key: string) => ordersFor(items, Number(key)).map(keysOf), [items])}
        onReorder={(key, place) => {
          onArrange();
          plan.reorder(ordersFor(items, Number(key))[place]);
        }}
      />
      <View style={styles.buttons}>
        <Button label="Add exercise" onPress={() => navigate('ChooseExercise', { day, slot })} />
        <Button
          label={workout?.time ? 'Change time' : 'Set a time'}
          onPress={() => navigate('WorkoutTime', { day, slot })}
        />
        <Button label="Add another workout" onPress={onAddAnother} />
      </View>
    </View>
  );
}

const NOTHING: WorkoutItem[] = [];

const styles = StyleSheet.create({
  buttons: { marginTop: 14, gap: 10 },
});
