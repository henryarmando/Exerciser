import { StyleSheet, View } from 'react-native';

import { restInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import { useExercises } from '../exercises/useExercises';
import type { WorkoutItem } from '../plan/workout';
import { ExerciseContent, GapContent, useRowSizes } from './WorkoutRows';

/** The Workout of a day that is over, as a WorkoutList that can only be read. */
export function PastWorkout({ items }: { items: WorkoutItem[] }) {
  const { find } = useExercises();
  const { targetInWords } = useAmounts();
  const sizes = useRowSizes();
  const nameOf = (item?: WorkoutItem) => (item?.kind === 'exercise' ? find(item.exerciseId).name : '');

  return (
    <View accessibilityLabel="Workout">
      {items.map((item, index) =>
        item.kind === 'exercise' ? (
          <View
            key={item.id}
            accessible
            accessibilityLabel={`${nameOf(item)}, ${targetInWords(item.target)}`}
            style={[styles.row, { minHeight: sizes.exercise(nameOf(item)) }]}
          >
            <ExerciseContent exercise={find(item.exerciseId)} target={item.target} />
          </View>
        ) : (
          <View
            key={item.id}
            accessible
            accessibilityLabel={`${restInWords(item.seconds)}, after ${nameOf(items[index - 1])}`}
            style={[styles.row, { minHeight: sizes.gap(restInWords(item.seconds)) }]}
          >
            <GapContent text={restInWords(item.seconds)} hasRest />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({ row: { justifyContent: 'center' } });
