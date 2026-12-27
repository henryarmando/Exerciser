import { Pressable, StyleSheet, View } from 'react-native';

import { CATEGORIES, type Category, type Exercise } from '../exercises/exercise';
import { categoryTints, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';

interface ExerciseListProps {
  exercises: Exercise[];
  /** What pressing one does, for a screen reader. */
  hint: string;
  onPress(exercise: Exercise): void;
}

/** Exercises grouped by Category, in name order. */
export function ExerciseList({ exercises, ...props }: ExerciseListProps) {
  return CATEGORIES.map((category) => (
    <CategoryGroup
      key={category}
      category={category}
      exercises={exercises.filter((exercise) => exercise.category === category)}
      {...props}
    />
  ));
}

interface CategoryGroupProps extends ExerciseListProps {
  category: Category;
}

function CategoryGroup({ category, exercises, hint, onPress }: CategoryGroupProps) {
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
            accessibilityHint={hint}
            onPress={() => onPress(exercise)}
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
