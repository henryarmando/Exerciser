import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints } from '../look/theme';
import { ExerciseList } from './ExerciseList';

export function ExercisesScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const { exercises } = useExercises();
  return (
    <TabScreen
      title="Exercises"
      subtitle={exercises.length === 1 ? '1 in your library' : `${exercises.length} in your library`}
      footer={<Button label="New exercise" kind="main" onPress={() => navigate('ExerciseForm', {})} />}
    >
      {exercises.length === 0 && (
        <EmptyState
          icon="exercises"
          tint={tints.arms}
          title="No exercises yet"
          message="Add the ones you do, and they will be listed here by category."
        />
      )}
      <ExerciseList
        exercises={exercises}
        hint="Opens it to edit or delete"
        onPress={(exercise) => navigate('ExerciseForm', { exerciseId: exercise.id })}
      />
    </TabScreen>
  );
}
