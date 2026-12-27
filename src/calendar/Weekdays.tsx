import { StyleSheet, View } from 'react-native';

import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { WEEKDAYS } from '../plan/day';
import type { WeekStart } from '../settings/settings';

interface WeekdaysProps {
  weekStart: WeekStart;
  /** Leaves them out for a screen reader, where each day below says its weekday anyway. */
  isSilent?: boolean;
}

/** The short names of the weekdays, above the columns of a month. */
export function Weekdays({ weekStart, isSilent = false }: WeekdaysProps) {
  const colors = useColors();
  return (
    <View
      style={styles.week}
      aria-hidden={isSilent}
      importantForAccessibility={isSilent ? 'no-hide-descendants' : 'auto'}
    >
      {[0, 1, 2, 3, 4, 5, 6].map((column) => {
        const name = WEEKDAYS[(weekStart + column) % 7];
        return (
          <Words
            key={name}
            accessibilityLabel={name}
            size={14}
            weight="semiBold"
            color={colors.quietText}
            maxFontSizeMultiplier={1.2} // Seven have to fit side by side
            style={styles.weekday}
          >
            {name.slice(0, 3)}
          </Words>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6 },
});
