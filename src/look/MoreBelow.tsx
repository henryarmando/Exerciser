import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from './Icon';

const FADE = 36;
const ARROW = 26;

interface MoreBelowProps {
  /** How far down it is scrolled, how much shows, and how much there is. */
  offset: SharedValue<number>;
  height: SharedValue<number>;
  contentHeight: SharedValue<number>;
  /** What is behind the content. */
  ground: string;
  /** Also shows an arrow in this colour, where scrolling may come as a surprise. */
  arrow?: string;
}

/** Lets the content fade out at the bottom of a scrolling view for as long as there is more of it. */
export function MoreBelow({ offset, height, contentHeight, ground, arrow }: MoreBelowProps) {
  const id = useId();
  const size = arrow ? FADE + ARROW : FADE;
  const style = useAnimatedStyle(() => {
    const left = height.get() === 0 ? 0 : contentHeight.get() - height.get() - offset.get();
    return { opacity: Math.min(1, Math.max(0, left / FADE)) };
  });
  return (
    <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.fade, { height: size }, style]}>
      <Svg width="100%" height={size}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ground} stopOpacity="0" />
            <Stop offset={FADE / size} stopColor={ground} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={size} fill={`url(#${id})`} />
      </Svg>
      {arrow && (
        <View style={styles.arrow}>
          <Icon name="down" size={ARROW} color={arrow} />
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  arrow: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
});
