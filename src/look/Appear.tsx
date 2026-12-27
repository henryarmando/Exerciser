import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useAppearing } from './useAppearing';

/** Lets a tab's content rise into place when the tab opens, unless the phone asks for reduced motion. */
export function Appear({ children }: { children: ReactNode }) {
  const progress = useAppearing(280);
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 24 }],
  }));

  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
