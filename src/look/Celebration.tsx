import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useAppearance } from '../phone/PhoneContext';
import { ink, tints } from './theme';

const DURATION = 900;
const COLORS = ['#ffffff', tints.abdomen, tints.legs, ink, tints.cardio, tints.arms];

/** Where each dot comes to rest: its angle in degrees, its distance from the middle, and its size. Between the arc and the screen's edge. */
const DOTS = [
  [8, 181, 10], [20, 178, 14], [33, 190, 9], [45, 180, 12], [58, 190, 16], [71, 176, 9], [83, 181, 11],
  [97, 177, 14], [109, 181, 9], [122, 178, 12], [135, 192, 15], [147, 179, 9], [160, 186, 13], [172, 179, 10],
];

/** Dots that burst from the middle and settle around a half circle. With reduced motion they are simply there. */
export function Celebration() {
  const { reducedMotion } = useAppearance();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) progress.set(1);
    // The phone layer already decided, so Reanimated mustn't ask the phone itself.
    else {
      progress.set(
        withTiming(1, { duration: DURATION, easing: Easing.out(Easing.back(1.4)), reduceMotion: ReduceMotion.Never }),
      );
    }
  }, [reducedMotion, progress]);

  return (
    <View testID="celebration" aria-hidden importantForAccessibility="no-hide-descendants" style={styles.middle}>
      {DOTS.map(([angle, distance, size], index) => (
        <Dot
          key={angle}
          progress={progress}
          x={-Math.cos((angle * Math.PI) / 180) * distance}
          y={-Math.sin((angle * Math.PI) / 180) * distance}
          size={size}
          color={COLORS[index % COLORS.length]}
        />
      ))}
    </View>
  );
}

interface DotProps {
  progress: SharedValue<number>;
  x: number;
  y: number;
  size: number;
  color: string;
}

function Dot({ progress, x, y, size, color }: DotProps) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x * progress.get() }, { translateY: y * progress.get() }, { scale: progress.get() }],
  }));
  return (
    <Animated.View
      style={[
        styles.dot,
        { width: size, height: size, borderRadius: size / 2, margin: -size / 2, backgroundColor: color },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  middle: { position: 'absolute', left: '50%', pointerEvents: 'none' },
  dot: { position: 'absolute' },
});
