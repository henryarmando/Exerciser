import { Pressable, StyleSheet, View } from 'react-native';

import { useSavedData } from '../data/SavedDataContext';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dateInWords, dateOf, WEEKDAYS, weekdayOf, weeksOf, type Day, type Month } from '../plan/day';
import { DayMark } from './DayMark';
import { dayStateOf, dayStates, type DayState } from './dayState';

interface MonthGridProps {
  month: Month;
  today: Day;
  onOpen(day: Day): void;
}

/** A month's days in weeks, each with its mark, and what the marks mean. */
export function MonthGrid({ month, today, onOpen }: MonthGridProps) {
  const { data } = useSavedData();
  const colors = useColors();
  const { weekStart } = data.settings;
  const weeks = weeksOf(month, weekStart).map((week) =>
    week.map((day) => day && { day, state: dayStateOf(data, day, today) }),
  );
  const shown = weeks.flat().flatMap((each) => (each ? [each.state] : []));

  return (
    <>
      <View style={styles.grid}>
        <View style={styles.week}>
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
        {weeks.map((week, index) => (
          <View key={index} style={styles.week}>
            {week.map((each, column) =>
              each ? (
                <DayCell key={column} {...each} isToday={each.day === today} onPress={() => onOpen(each.day)} />
              ) : (
                <View key={column} style={styles.empty} />
              ),
            )}
          </View>
        ))}
      </View>
      <Legend shown={shown} />
    </>
  );
}

interface DayCellProps {
  day: Day;
  state: DayState;
  isToday: boolean;
  onPress(): void;
}

function DayCell({ day, state, isToday, onPress }: DayCellProps) {
  const colors = useColors();
  const name = `${WEEKDAYS[weekdayOf(day)]} ${dateInWords(day)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${isToday ? 'today, ' : ''}${dayStates[state].toLowerCase()}`}
      onPress={onPress}
      style={({ pressed }) => [styles.day, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.number, isToday && { backgroundColor: colors.text }]}>
        <Words maxFontSizeMultiplier={1.4} size={17} weight={isToday ? 'bold' : 'medium'} color={isToday ? colors.ground : colors.text}>
          {dateOf(day)}
        </Words>
      </View>
      <DayMark state={state} size={24} />
    </Pressable>
  );
}

const ALWAYS: DayState[] = ['completed', 'planned', 'endedEarly', 'missed'];
const RARE: DayState[] = ['inProgress', 'nothingFinished'];

function Legend({ shown }: { shown: DayState[] }) {
  return (
    <View accessibilityLabel="What the marks mean" style={styles.legend}>
      {[...ALWAYS, ...RARE.filter((state) => shown.includes(state))].map((state) => (
        <View key={state} style={styles.meaning}>
          <DayMark state={state} size={22} />
          <Words size={16}>{dayStates[state]}</Words>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wider than other content, so that each day is at least 48 across on a screen of 360
  grid: { marginHorizontal: -12 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 6 },
  empty: { flex: 1 },
  day: { flex: 1, minHeight: 64, alignItems: 'center', gap: 2, paddingTop: 2, paddingBottom: 6 },
  number: { minWidth: 32, minHeight: 32, borderRadius: 24, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 10, marginTop: 14 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
