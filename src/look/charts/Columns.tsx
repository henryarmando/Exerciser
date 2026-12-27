import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { coral, useColors } from '../theme';
import { useAppearing } from '../useAppearing';
import { Words } from '../Words';

const HEIGHT = 132;

export interface Column {
  /** In full: "Thursday 24 December" */
  name: string;
  /** What fits below the column, or nothing if its neighbours have no room for it. */
  shortName: string | null;
  value: number;
}

interface ColumnsProps {
  /** What the columns measure, for a screen reader: "Workout time by day" */
  title: string;
  columns: Column[];
  inWords(value: number): string;
}

/**
 * Something measured over time. One column has its amount written out: the highest until another is
 * tapped. A screen reader gets every amount at once. Give it another `key` for other data, so that
 * the columns grow again.
 */
export function Columns({ title, columns, inWords }: ColumnsProps) {
  const colors = useColors();
  const progress = useAppearing(500);
  const highest = Math.max(...columns.map(({ value }) => value));
  const [chosen, setChosen] = useState(() => columns.findIndex(({ value }) => value === highest));
  if (highest === 0) return null;

  const { name, value } = columns[chosen];
  const amounts = columns
    .filter((column) => column.value > 0)
    .map((column) => `${column.name}, ${inWords(column.value)}.`);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${title}. ${amounts.join(' ')}`}>
      <View style={styles.chosen}>
        <Words size={17} weight="bold">
          {value > 0 ? inWords(value) : 'Nothing'}
        </Words>
        <Words size={16} color={colors.quietText}>
          {name}
        </Words>
      </View>
      <View style={styles.columns}>
        {columns.map((column, index) => (
          // As tall as the chart, so that low columns are as easy to tap. The chart speaks for all of them.
          <Pressable key={column.name} accessible={false} onPress={() => setChosen(index)} style={styles.slot}>
            <View style={[styles.space, { borderColor: colors.handle }]}>
              {column.value > 0 && (
                <Bar progress={progress} height={Math.max(4, (column.value / highest) * HEIGHT)} />
              )}
            </View>
            <View style={[styles.dot, index === chosen && { backgroundColor: colors.text }]} />
            {/* Wider than a slot, because only some have a name when there are many */}
            <View style={styles.under}>
              {column.shortName !== null && (
                <Words
                  size={13}
                  weight={index === chosen ? 'bold' : 'medium'}
                  color={index === chosen ? colors.text : colors.quietText}
                  maxFontSizeMultiplier={1.2}
                  numberOfLines={1}
                >
                  {column.shortName}
                </Words>
              )}
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Slides up from behind the baseline, which keeps its rounded top in shape. */
function Bar({ progress, height }: { progress: SharedValue<number>; height: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * height }] }));
  return <Animated.View testID="bar" style={[styles.bar, { height }, style]} />;
}

const styles = StyleSheet.create({
  chosen: { marginLeft: 4, marginBottom: 14 },
  columns: { flexDirection: 'row' },
  slot: { flex: 1, alignItems: 'center' },
  space: { alignSelf: 'stretch', height: HEIGHT, borderBottomWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { width: '100%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: coral },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 5 },
  under: { width: 40, alignItems: 'center', marginTop: 2, minHeight: 18 },
});
