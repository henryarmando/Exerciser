import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Appear } from './Appear';
import { MoreBelow } from './MoreBelow';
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
  /** Sits below that, beside the subtitle. */
  corner?: ReactNode;
  /** Stays in reach at the bottom while the content scrolls. */
  footer?: ReactNode;
  children: ReactNode;
}

/** A name can be 60 letters long. Shrunk onto one line, that would be too small to read. */
function shapeOf({ length }: string, fontScale: number) {
  if (length <= 14) return { size: 44, lines: 1 };
  return length <= 30 ? { size: 28, lines: 2 } : { size: 21, lines: fontScale > 1.2 ? 5 : 3 };
}

/** A coral header with its curved lower edge, and the screen's content below. */
export function TabScreen({ title, subtitle, action, corner, footer, children }: TabScreenProps) {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const view = useAnimatedRef<Animated.ScrollView>();
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => offset.set(contentOffset.y));
  const [headingHeight, setHeadingHeight] = useState(0);
  // Lower if the words need it, because a name is long or text is large
  const edge = Math.max(top + HEADER_EDGE, headingHeight + 8);
  const dip = edge + CURVE;
  const height = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const shape = shapeOf(title, fontScale);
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
        <View onLayout={({ nativeEvent }) => setHeadingHeight(nativeEvent.layout.height)}>
          <View style={[styles.heading, { paddingTop: top + 24 }]}>
            <Words
              accessibilityRole="header"
              size={shape.size}
              weight="bold"
              color={ink}
              style={[styles.title, { letterSpacing: shape.size / -30 }]}
              numberOfLines={shape.lines}
              adjustsFontSizeToFit
            >
              {title}
            </Words>
            {action}
          </View>
          {subtitle && (
            <View style={styles.under}>
              <Words size={17} color={ink} style={styles.subtitle}>
                {subtitle}
              </Words>
              {corner}
            </View>
          )}
        </View>
      </View>
      <Appear>
        <View style={styles.fill}>
          <Animated.ScrollView
            ref={view}
            onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
            onContentSizeChange={(_, each) => contentHeight.set(each)}
            onScroll={onScroll}
            scrollEventThrottle={1}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <ScrollingContext.Provider value={scrolling}>{children}</ScrollingContext.Provider>
          </Animated.ScrollView>
          <MoreBelow offset={offset} height={height} contentHeight={contentHeight} ground={colors.ground} />
        </View>
        {footer && <View style={styles.footer}>{footer}</View>}
      </Appear>
    </View>
  );
}

/** The same for a screen that opens over the tabs, and so has nothing under it to keep it off the phone's edge. */
export function OverTabsScreen(props: TabScreenProps) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.fill, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}>
      <TabScreen {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 26, paddingRight: 24 },
  title: { flex: 1 },
  under: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 26, paddingRight: 24 },
  subtitle: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
  footer: { paddingHorizontal: 24, paddingTop: 12, gap: 10 },
});
