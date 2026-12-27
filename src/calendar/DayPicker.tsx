import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { tints, ink, useColors } from '../look/theme';
import { Turn } from '../look/Turn';
import { Words } from '../look/Words';
import { dateOf, dayInWords, monthAfter, monthInWords, monthOf, WEEKDAYS, weeksOf, type Day } from '../plan/day';
import { useSettings } from '../settings/useSettings';

interface DayPickerProps {
  chosen: Day | null;
  /** Earlier days can't be chosen. */
  first: Day;
  onChoose(day: Day): void;
}

/** Chooses one day from a small calendar. */
export function DayPicker({ chosen, first, onChoose }: DayPickerProps) {
  const colors = useColors();
  const { weekStart } = useSettings().settings;
  const [month, setMonth] = useState(monthOf(chosen ?? first));

  return (
    <View style={styles.picker}>
      <View style={styles.months}>
        <Turn
          icon="previous"
          label="Earlier month"
          isOff={month === monthOf(first)}
          onPress={() => setMonth(monthAfter(month, -1))}
        />
        <Words accessibilityLiveRegion="polite" size={18} weight="bold" style={styles.month}>
          {monthInWords(month)}
        </Words>
        <Turn icon="next" label="Later month" onPress={() => setMonth(monthAfter(month, 1))} />
      </View>
      {/* Each day says its weekday, so a screen reader needn't meet these */}
      <View style={styles.week} aria-hidden importantForAccessibility="no-hide-descendants">
        {[0, 1, 2, 3, 4, 5, 6].map((column) => (
          <Words key={column} size={14} weight="semiBold" color={colors.quietText} maxFontSizeMultiplier={1.2} style={styles.weekday}>
            {WEEKDAYS[(weekStart + column) % 7].slice(0, 3)}
          </Words>
        ))}
      </View>
      {weeksOf(month, weekStart).map((week, index) => (
        <View key={index} style={styles.week}>
          {week.map((day, column) => {
            if (!day) return <View key={column} style={styles.day} />;
            const isChosen = day === chosen;
            const isOff = day < first;
            return (
              <Pressable
                key={column}
                accessibilityRole="button"
                accessibilityLabel={dayInWords(day)}
                accessibilityState={{ selected: isChosen, disabled: isOff }}
                disabled={isOff}
                onPress={() => onChoose(day)}
                style={styles.day}
              >
                <View style={[styles.number, isChosen && { backgroundColor: tints.cardio }]}>
                  <Words
                    size={17}
                    maxFontSizeMultiplier={1.4}
                    weight={isChosen ? 'bold' : 'medium'}
                    color={isChosen ? ink : isOff ? colors.quietText : colors.text}
                    style={isOff && styles.off}
                  >
                    {dateOf(day)}
                  </Words>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // As wide as the calendar's month, so that each day is at least 48 across on a screen of 360
  picker: { marginHorizontal: -12 },
  months: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 12, marginBottom: 4 },
  month: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6 },
  day: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  number: { minWidth: 40, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.6, textDecorationLine: 'line-through' },
});
