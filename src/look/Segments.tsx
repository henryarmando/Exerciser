import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from './theme';
import { Words } from './Words';

interface SegmentsProps<Value> {
  options: { value: Value; name: string; /** For a screen reader, if the name isn't enough. */ spoken?: string }[];
  chosen: Value;
  onChoose(value: NoInfer<Value>): void;
}

/** Switches between a few views of the same screen. More than fit in one row go on in the next. */
export function Segments<Value extends string | number>({ options, chosen, onChoose }: SegmentsProps<Value>) {
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" style={[styles.all, { backgroundColor: colors.softGround }]}>
      {options.map(({ value, name, spoken }) => {
        const isChosen = value === chosen;
        return (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={spoken}
            accessibilityState={{ checked: isChosen }}
            onPress={() => onChoose(value)}
            style={[styles.one, isChosen && { backgroundColor: colors.text }]}
          >
            <Words
              size={16}
              weight={isChosen ? 'bold' : 'medium'}
              color={isChosen ? colors.ground : colors.text}
              maxFontSizeMultiplier={1.2}
            >
              {name}
            </Words>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 28, padding: 4 },
  one: { flexGrow: 1, flexBasis: 0, minWidth: 'auto', minHeight: 48, borderRadius: 24, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
});
