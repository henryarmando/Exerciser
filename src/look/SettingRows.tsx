import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ink, tints, useColors } from './theme';
import { Words } from './Words';

interface SwitchRowProps {
  label: string;
  isOn: boolean;
  onChange(isOn: boolean): void;
}

/** Something that is either on or off. */
export function SwitchRow({ label, isOn, onChange }: SwitchRowProps) {
  const colors = useColors();
  return (
    <Row
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: isOn }}
      onPress={() => onChange(!isOn)}
      label={label}
    >
      <View
        style={[
          styles.track,
          { borderColor: isOn ? tints.chest : colors.handle },
          isOn && { backgroundColor: tints.chest, alignItems: 'flex-end' },
        ]}
      >
        <View style={[styles.thumb, { backgroundColor: isOn ? ink : colors.handle }]}>
          {isOn && (
            <Words size={14} weight="bold" color={tints.chest} maxFontSizeMultiplier={1}>
              ✓
            </Words>
          )}
        </View>
      </View>
    </Row>
  );
}

interface ValueRowProps {
  label: string;
  value: string;
  /** What pressing it does, for a screen reader. */
  hint: string;
  onPress(): void;
}

/** Something set on a screen of its own, and what it is now. */
export function ValueRow({ label, value, hint, onPress }: ValueRowProps) {
  const colors = useColors();
  return (
    <Row
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityHint={hint}
      onPress={onPress}
      label={label}
    >
      <View style={[styles.value, { backgroundColor: colors.softGround }]}>
        <Words size={17} weight="semiBold">
          {value}
        </Words>
      </View>
    </Row>
  );
}

interface RowProps extends ComponentProps<typeof Pressable> {
  label: string;
  children: ReactNode;
}

function Row({ label, children, ...props }: RowProps) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]} {...props}>
      <Words size={17} style={styles.label}>
        {label}
      </Words>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 4 },
  label: { flex: 1 },
  track: { width: 56, height: 32, borderRadius: 16, borderWidth: 2, padding: 2, justifyContent: 'center' },
  thumb: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  value: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
