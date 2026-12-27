import { useEffect } from 'react';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useAppearance } from '../phone/PhoneContext';
import { useColors } from './theme';

const RADIUS = 150;
const THICKNESS = 30;
const LENGTH = Math.PI * RADIUS;
const WIDTH = 2 * RADIUS + THICKNESS;
const HEIGHT = RADIUS + THICKNESS;
const LINE = `M15 ${HEIGHT - 15}A${RADIUS} ${RADIUS} 0 0 1 ${WIDTH - 15} ${HEIGHT - 15}`;

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface ArcProps {
  /** How much is left, from 1 to 0. */
  left: number;
  /** How long until it is empty, or null while it stands still. */
  secondsLeft: number | null;
  /** Smaller than 1 where there is less room. */
  scale?: number;
}

/** A thick half circle that empties smoothly, or in steps with reduced motion. */
export function Arc({ left, secondsLeft, scale = 1 }: ArcProps) {
  const { timer } = useColors();
  const { reducedMotion } = useAppearance();
  const shown = useSharedValue(left);

  // Started again every time the clock is read, so it never strays from it
  useEffect(() => {
    shown.set(left);
    if (reducedMotion || !secondsLeft) return;
    shown.set(
      withTiming(0, { duration: secondsLeft * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never }),
    );
  }, [left, secondsLeft, reducedMotion, shown]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDasharray: [LENGTH * shown.get(), 2 * LENGTH],
    // An empty line would still show its round end
    strokeOpacity: shown.get() > 0 ? 1 : 0,
  }));

  const line = { d: LINE, fill: 'none', strokeWidth: THICKNESS, strokeLinecap: 'round' } as const;
  return (
    <Svg width={WIDTH * scale} height={HEIGHT * scale} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}>
      <Path {...line} stroke={timer.track} />
      <AnimatedPath {...line} stroke={timer.arc} animatedProps={animatedProps} />
    </Svg>
  );
}
