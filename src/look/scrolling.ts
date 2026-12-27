import { createContext } from 'react';
import type Animated from 'react-native-reanimated';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';

/** The view a screen's content scrolls in, for content that needs to scroll it. */
export const ScrollingContext = createContext<{
  view: AnimatedRef<Animated.ScrollView>;
  offset: SharedValue<number>;
  /** Where the view starts on the screen, and how much of it shows. */
  top: number;
  height: SharedValue<number>;
} | null>(null);
