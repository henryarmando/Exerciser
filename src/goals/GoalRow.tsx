import { Pressable, StyleSheet, View } from 'react-native';

import { ProgressBar } from '../look/charts/ProgressBar';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { GoalProgress } from './progress';
import { useGoalInWords } from './useGoalInWords';

interface GoalRowProps {
  title: string;
  progress: GoalProgress;
  /** In a period that is over, it was either met or not. */
  isOver?: boolean;
  /** What pressing it does, for a screen reader. */
  hint: string;
  onPress(): void;
}

/** A Goal with how far it got, as a bar and in words. */
export function GoalRow({ title, progress, isOver, hint, onPress }: GoalRowProps) {
  const colors = useColors();
  const inWords = useGoalInWords();
  const share = progress.done / progress.goal.amount;
  const amounts = inWords.amounts(progress);
  const status = isOver ? metOrNot(progress) : inWords.status(progress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amounts}, ${status.charAt(0).toLowerCase()}${status.slice(1)}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.floor(share * 100)) }}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.words}>
        <Words size={20} weight="bold" style={styles.title}>
          {title}
        </Words>
        <Words size={16} weight="semiBold" style={styles.amounts}>
          {amounts}
        </Words>
      </View>
      <ProgressBar share={share} isReached={progress.isReached} />
      <Words size={15} color={colors.quietText}>
        {status}
      </Words>
    </Pressable>
  );
}

export const metOrNot = ({ isReached }: GoalProgress) => (isReached ? 'Met' : 'Not met');

const styles = StyleSheet.create({
  row: { marginTop: 16, marginHorizontal: 4, minHeight: 72 },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  title: { letterSpacing: -0.4 },
  amounts: { flexShrink: 1 },
});
