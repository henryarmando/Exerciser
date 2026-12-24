import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Appear } from './Appear';
import { coral, ink, useColors } from './theme';
import { Words } from './Words';

const HEADER_EDGE = 150; // Where the curve meets the sides, below the status bar
const CURVE = 46;

interface TabScreenProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** A tab's coral header with its curved lower edge, and the tab's content below. */
export function TabScreen({ title, subtitle, children }: TabScreenProps) {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const edge = top + HEADER_EDGE;
  const dip = edge + CURVE;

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
          <Words size={17} color={ink}>
            {subtitle}
          </Words>
        </View>
      </View>
      <Appear>
        <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      </Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  heading: { paddingHorizontal: 26 },
  title: { letterSpacing: -1.5 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
});
