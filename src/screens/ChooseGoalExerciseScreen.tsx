import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { EmptyState } from '../look/EmptyState';
import { FormScreen } from '../look/Form';
import { tints } from '../look/theme';
import { ExerciseList } from './ExerciseList';

/** The first step of adding a Goal from the Goals tab. The form takes its place, so both ways out lead back there. */
export function ChooseGoalExerciseScreen({ navigation }: NativeStackScreenProps<Screens, 'ChooseGoalExercise'>) {
  const { exercises } = useExercises();
  return (
    <FormScreen title="Add goal" subtitle="Choose an exercise" onCancel={navigation.goBack}>
      {exercises.length === 0 && (
        <EmptyState
          icon="exercises"
          tint={tints.arms}
          title="No exercises yet"
          message="Add one in Exercises first, and then you can set a goal for it."
        />
      )}
      <ExerciseList
        exercises={exercises}
        hint="Sets a goal for it"
        onPress={({ id }) => navigation.replace('GoalForm', { exerciseId: id })}
      />
    </FormScreen>
  );
}
