import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';
import { useColors } from './theme';

interface TurnProps {
  icon: 'previous' | 'next';
  label: string;
  /** There is nothing further that way. */
  isOff?: boolean;
  onPress(): void;
}

/** The round button that goes back or forward in time. */
export function Turn({ icon, label, isOff = false, onPress }: TurnProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={isOff}
      onPress={onPress}
      style={({ pressed }) => [
        styles.turn,
        { backgroundColor: colors.softGround, opacity: pressed ? 0.7 : isOff ? 0.35 : 1 },
      ]}
    >
      <Icon name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  turn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
