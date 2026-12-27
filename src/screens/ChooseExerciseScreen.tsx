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

/** The first step of adding an Exercise to a day's Workout, or to a Session being logged by hand. */
export function ChooseExerciseScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ChooseExercise'>) {
  const { day, slot, logAs } = route.params;
  const { exercises } = useExercises();
  const { isOver } = usePlan(day, slot);
  const isLogging = logAs !== undefined;
  if (isOver && !isLogging) return <DayOver onClose={navigation.goBack} />;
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
          message="Make one first, and then you can add it here."
        />
      )}
      <ExerciseList
        exercises={exercises}
        hint={isLogging ? 'Enters how much of it you did' : 'Sets how much of it to do'}
        onPress={({ id }) =>
          isLogging
            ? navigation.navigate('HandLogItem', { day, slot, exerciseId: id, id: logAs })
            : navigation.navigate('ExerciseItem', { day, slot, exerciseId: id })
        }
      />
    </FormScreen>
  );
}
