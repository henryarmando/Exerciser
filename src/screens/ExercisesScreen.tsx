import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { CATEGORIES, type Category, type Exercise } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { categoryTints, ink, tints, useColors } from '../look/theme';
import { Words } from '../look/Words';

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
      {CATEGORIES.map((category) => (
        <CategoryGroup
          key={category}
          category={category}
          exercises={exercises.filter((exercise) => exercise.category === category)}
          onOpen={(exercise) => navigate('ExerciseForm', { exerciseId: exercise.id })}
        />
      ))}
    </TabScreen>
  );
}

interface CategoryGroupProps {
  category: Category;
  exercises: Exercise[];
  onOpen(exercise: Exercise): void;
}

function CategoryGroup({ category, exercises, onOpen }: CategoryGroupProps) {
  const colors = useColors();
  if (exercises.length === 0) return null;
  return (
    <View style={styles.group} accessibilityLabel={category}>
      <View style={[styles.category, { backgroundColor: categoryTints[category] }]}>
        <Words accessibilityRole="header" size={17} weight="bold" color={ink}>
          {category}
        </Words>
      </View>
      {[...exercises]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((exercise) => (
          <Pressable
            key={exercise.id}
            accessibilityRole="button"
            accessibilityLabel={exercise.name}
            accessibilityHint="Opens it to edit or delete"
            onPress={() => onOpen(exercise)}
            style={({ pressed }) => [styles.exercise, pressed && { opacity: 0.6 }]}
          >
            <Words size={22} weight="bold" style={styles.name}>
              {exercise.name}
            </Words>
            <Words size={16} color={colors.quietText}>
              {capitalised(exercise.trackingTypes.join(', '))}
            </Words>
          </Pressable>
        ))}
    </View>
  );
}

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const styles = StyleSheet.create({
  group: { marginBottom: 24 },
  category: { alignSelf: 'flex-start', borderRadius: 20, paddingHorizontal: 18, paddingVertical: 8, marginBottom: 6 },
  exercise: { minHeight: 64, paddingHorizontal: 18, paddingVertical: 8, justifyContent: 'center' },
  name: { letterSpacing: -0.4 },
});
