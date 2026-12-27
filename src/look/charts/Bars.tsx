import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { coral, ink } from '../theme';
import { useAppearing } from '../useAppearing';
import { Words } from '../Words';

export interface BarRow {
  name: string;
  /** Behind the name, for something that has a colour of its own elsewhere in the app. */
  tint: string;
  value: number;
}

interface BarsProps {
  rows: BarRow[];
  inWords(value: number): string;
}

/** Amounts to compare with each other, each under its name and with its amount written out. */
export function Bars({ rows, inWords }: BarsProps) {
  const progress = useAppearing(500);
  const highest = Math.max(...rows.map(({ value }) => value));
  return rows.map(({ name, tint, value }) => (
    <View key={name} accessible accessibilityLabel={`${name}, ${inWords(value)}`} style={styles.row}>
      <View style={styles.words}>
        <View style={[styles.name, { backgroundColor: tint }]}>
          <Words size={16} weight="bold" color={ink}>
            {name}
          </Words>
        </View>
        <Words size={16} weight="semiBold">
          {inWords(value)}
        </Words>
      </View>
      <View style={styles.space}>
        <Bar progress={progress} share={value / highest} />
      </View>
    </View>
  ));
}

function Bar({ progress, share }: { progress: SharedValue<number>; share: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(progress.get() - 1) * 100}%` }] }));
  return <Animated.View testID="bar" style={[styles.bar, { width: `${share * 100}%` }, style]} />;
}

const styles = StyleSheet.create({
  row: { marginTop: 14 },
  words: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 4 },
  name: { borderRadius: 18, paddingHorizontal: 16, paddingVertical: 6 },
  space: { marginTop: 8, overflow: 'hidden' },
  bar: { height: 12, minWidth: 12, borderTopRightRadius: 6, borderBottomRightRadius: 6, backgroundColor: coral },
});
