import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { FormScreen } from '../look/Form';
import { tints } from '../look/theme';
import { usePlan } from '../plan/usePlan';
import { DayOver } from './DayOver';
import { ExerciseList } from './ExerciseList';

/** The first step of adding an Exercise to a day's Workout. */
export function ChooseExerciseScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ChooseExercise'>) {
  const { day } = route.params;
  const { exercises } = useExercises();
  const { isOver } = usePlan(day);
  if (isOver) return <DayOver onClose={navigation.goBack} />;
  return (
    <FormScreen
      title="Add"
      subtitle="Choose an exercise"
      onCancel={navigation.goBack}
      footer={<Button label="New exercise" onPress={() => navigation.navigate('ExerciseForm', {})} />}
    >
      {exercises.length === 0 && (
        <EmptyState
          icon="exercises"
          tint={tints.arms}
          title="No exercises yet"
          message="Make one first, and then you can add it to your workout."
        />
      )}
      <ExerciseList
        exercises={exercises}
        hint="Sets how much of it to do"
        onPress={({ id }) => navigation.navigate('ExerciseItem', { day, exerciseId: id })}
      />
    </FormScreen>
  );
}
