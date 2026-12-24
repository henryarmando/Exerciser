import { useIsFocused } from '@react-navigation/native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useAppearance } from '../phone/PhoneContext';

/** Lets a tab's content rise into place when the tab opens, unless the phone asks for reduced motion. */
export function Appear({ children }: { children: ReactNode }) {
  const { reducedMotion } = useAppearance();
  const isFocused = useIsFocused();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) progress.set(1);
    // The phone layer already decided, so Reanimated mustn't ask the phone itself.
    else if (isFocused) progress.set(withTiming(1, { duration: 280, reduceMotion: ReduceMotion.Never }));
    else progress.set(0);
  }, [isFocused, reducedMotion, progress]);

  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 24 }],
  }));

  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
