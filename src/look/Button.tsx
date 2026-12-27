import { Pressable, StyleSheet } from 'react-native';

import { ink, useColors } from './theme';
import { Words } from './Words';

interface ButtonProps {
  label: string;
  /** For a screen reader, if the label is too short to be clear. */
  spoken?: string;
  onPress(): void;
  /**
   * `main` is the one thing a screen is for. `quiet` is anything else.
   * `header` is small, for the coral header.
   */
  kind?: 'main' | 'quiet' | 'header';
}

export function Button({ label, spoken, onPress, kind = 'quiet' }: ButtonProps) {
  const colors = useColors();
  const [background, text] = {
    main: [colors.text, colors.ground],
    quiet: [colors.softGround, colors.text],
    header: [ink, '#ffffff'],
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [styles[kind], { backgroundColor: background, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words
        // The header has a title to leave room for
        maxFontSizeMultiplier={kind === 'header' ? 1.2 : undefined}
        size={kind === 'main' ? 23 : 17}
        weight={kind === 'quiet' ? 'semiBold' : 'bold'}
        color={text}
        style={styles.label}
      >
        {label}
      </Words>
    </Pressable>
  );
}

const shape = { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 8 } as const;

const styles = StyleSheet.create({
  label: { textAlign: 'center' },
  main: { ...shape, minHeight: 74, borderRadius: 37 },
  quiet: { ...shape, minHeight: 56, borderRadius: 28 },
  header: { ...shape, minHeight: 48, borderRadius: 24 },
});
