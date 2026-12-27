import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { coral, ink, useColors } from '../theme';
import { useAppearing } from '../useAppearing';
import { Words } from '../Words';

interface ProgressBarProps {
  /** Between 0 and 1. More than all of it is shown as full. */
  share: number;
  isReached: boolean;
}

/** How much of something is done, ending in a tick once all of it is. What it means must be in words beside it. */
export function ProgressBar({ share, isReached }: ProgressBarProps) {
  const colors = useColors();
  const progress = useAppearing(500);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(progress.get() - 1) * 100}%` }] }));
  return (
    <View style={styles.row}>
      <View style={[styles.track, { backgroundColor: colors.restLine }]}>
        {share > 0 && (
          <Animated.View testID="progress" style={[styles.bar, { width: `${Math.min(1, share) * 100}%` }, style]} />
        )}
      </View>
      {isReached && (
        <View style={styles.tick}>
          <Words size={15} weight="bold" color={ink} maxFontSizeMultiplier={1}>
            ✓
          </Words>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 28, justifyContent: 'center' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  bar: { height: 12, minWidth: 12, borderRadius: 6, backgroundColor: coral },
  tick: {
    position: 'absolute',
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
