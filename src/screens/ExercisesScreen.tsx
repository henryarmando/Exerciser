import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints } from '../look/theme';

export function ExercisesScreen() {
  return (
    <TabScreen title="Exercises" subtitle="Your library">
      <EmptyState
        icon="exercises"
        tint={tints.arms}
        title="No exercises yet"
        message="Your exercises will be listed here by category, from chest and legs to cardio."
      />
    </TabScreen>
  );
}
