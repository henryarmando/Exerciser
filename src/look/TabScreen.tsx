import { useMemo, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Appear } from './Appear';
import { ScrollingContext } from './scrolling';
import { coral, ink, useColors } from './theme';
import { Words } from './Words';

const HEADER_EDGE = 150; // Where the curve meets the sides, below the status bar
const CURVE = 46;

interface TabScreenProps {
  title: string;
  subtitle?: string;
  /** Sits at the right of the header. */
  action?: ReactNode;
  /** Stays in reach at the bottom while the content scrolls. */
  footer?: ReactNode;
  children: ReactNode;
}

/** A coral header with its curved lower edge, and the screen's content below. */
export function TabScreen({ title, subtitle, action, footer, children }: TabScreenProps) {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const view = useAnimatedRef<Animated.ScrollView>();
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => offset.set(contentOffset.y));
  const edge = top + HEADER_EDGE;
  const dip = edge + CURVE;
  const height = useSharedValue(0);
  const scrolling = useMemo(() => ({ view, offset, top: dip, height }), [view, offset, dip, height]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]}>
      <View style={{ height: dip }}>
        <Svg width={width} height={dip} style={StyleSheet.absoluteFill}>
          <Path
            d={`M0 0H${width}V${edge}C${width * 0.77} ${dip} ${width * 0.31} ${dip} 0 ${edge}Z`}
            fill={coral}
          />
        </Svg>
        <View style={[styles.heading, { paddingTop: top + 24 }]}>
          <View style={styles.fill}>
            <Words
              accessibilityRole="header"
              size={44}
              weight="bold"
              color={ink}
              style={styles.title}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {title}
            </Words>
            {subtitle && (
              <Words size={17} color={ink}>
                {subtitle}
              </Words>
            )}
          </View>
          {action}
        </View>
      </View>
      <Appear>
        <Animated.ScrollView
          ref={view}
          onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
          onScroll={onScroll}
          scrollEventThrottle={1}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <ScrollingContext.Provider value={scrolling}>{children}</ScrollingContext.Provider>
        </Animated.ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 26, paddingRight: 24 },
  title: { letterSpacing: -1.5 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 10 },
});
