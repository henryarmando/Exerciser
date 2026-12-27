import type { ReactNode } from 'react';
import { StyleSheet, View, type ScrollViewProps } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';

import { MoreBelow } from './MoreBelow';

interface FadingScrollProps extends Pick<ScrollViewProps, 'contentContainerStyle'> {
  /** What is behind the content. */
  ground: string;
  /** The colour of the arrow that says there is more. */
  arrow: string;
  children: ReactNode;
}

/** Content that scrolls above buttons that don't, and shows that there is more of it. */
export function FadingScroll({ ground, arrow, contentContainerStyle, children }: FadingScrollProps) {
  const offset = useSharedValue(0);
  const height = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => offset.set(contentOffset.y));
  return (
    <View style={styles.fill}>
      <Animated.ScrollView
        onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
        onContentSizeChange={(_, each) => contentHeight.set(each)}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </Animated.ScrollView>
      <MoreBelow offset={offset} height={height} contentHeight={contentHeight} ground={ground} arrow={arrow} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
