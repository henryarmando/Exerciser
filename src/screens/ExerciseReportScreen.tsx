import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { GoalsSection } from '../goals/GoalsSection';
import { Button } from '../look/Button';
import { TabScreen } from '../look/TabScreen';
import { useColors } from '../look/theme';

/** One Exercise's own page in Reports. */
export function ExerciseReportScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ExerciseReport'>) {
  const { exerciseId } = route.params;
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();
  const { exercises, find } = useExercises();
  const exercise = find(exerciseId);
  return (
    <View style={[styles.fill, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}>
      <TabScreen
        title={exercise.name}
        subtitle={exercises.includes(exercise) ? exercise.category : 'No longer in your library'}
        action={<Button label="Back" kind="header" onPress={navigation.goBack} />}
      >
        <GoalsSection exerciseId={exerciseId} />
      </TabScreen>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
