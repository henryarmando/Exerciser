import { Pressable, StyleSheet, View } from 'react-native';

import { useSavedData } from '../data/SavedDataContext';
import { GoalFlag } from '../goals/GoalFlag';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dateOf, dayInWords, weeksOf, type Day, type Month } from '../plan/day';
import { DayMark } from './DayMark';
import { dayStateOf, dayStates, slotsOn, type DayState } from './dayState';
import { Weekdays } from './Weekdays';

interface MonthGridProps {
  month: Month;
  today: Day;
  /** The days on which a Goal was reached. */
  reached: ReadonlySet<Day>;
  onOpen(day: Day): void;
}

/** A month's days in weeks, each with its mark, and what the marks mean. */
export function MonthGrid({ month, today, reached, onOpen }: MonthGridProps) {
  const { data } = useSavedData();
  const { weekStart } = data.settings;
  const weeks = weeksOf(month, weekStart).map((week) =>
    week.map((day) => day && { day, state: dayStateOf(data, day, today), workouts: slotsOn(data, day).length, isGoalReached: reached.has(day) }),
  );
  const shown = weeks.flat().flatMap((each) => (each ? [each.state] : []));

  return (
    <>
      <View style={styles.grid}>
        <Weekdays weekStart={weekStart} />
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
      <Legend shown={shown} hasGoals={reached.size > 0} />
    </>
  );
}

interface DayCellProps {
  day: Day;
  state: DayState;
  /** How many there are. */
  workouts: number;
  isGoalReached: boolean;
  isToday: boolean;
  onPress(): void;
}

function DayCell({ day, state, workouts, isGoalReached, isToday, onPress }: DayCellProps) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dayInWords(day)}, ${isToday ? 'today, ' : ''}${dayStates[state].toLowerCase()}${workouts > 1 ? `, ${workouts} workouts` : ''}${isGoalReached ? ', goal reached' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [styles.day, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.number, isToday && { backgroundColor: colors.text }]}>
        <Words maxFontSizeMultiplier={1.4} size={17} weight={isToday ? 'bold' : 'medium'} color={isToday ? colors.ground : colors.text}>
          {dateOf(day)}
        </Words>
      </View>
      <View>
        <DayMark state={state} size={24} />
        {isGoalReached && (
          <View style={styles.flag}>
            <GoalFlag isReached size={16} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const ALWAYS: DayState[] = ['completed', 'planned', 'endedEarly', 'missed'];
const RARE: DayState[] = ['inProgress', 'nothingFinished'];

function Legend({ shown, hasGoals }: { shown: DayState[]; hasGoals: boolean }) {
  return (
    <View accessibilityLabel="What the marks mean" style={styles.legend}>
      {[...ALWAYS, ...RARE.filter((state) => shown.includes(state))].map((state) => (
        <View key={state} style={styles.meaning}>
          <DayMark state={state} size={22} />
          <Words size={16}>{dayStates[state]}</Words>
        </View>
      ))}
      {hasGoals && (
        <View style={styles.meaning}>
          <GoalFlag isReached size={22} />
          <Words size={16}>Goal reached</Words>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wider than other content, so that each day is at least 48 across on a screen of 360
  grid: { marginHorizontal: -12 },
  week: { flexDirection: 'row' },
  empty: { flex: 1 },
  day: { flex: 1, minHeight: 64, alignItems: 'center', gap: 2, paddingTop: 2, paddingBottom: 6 },
  number: { minWidth: 32, minHeight: 32, borderRadius: 24, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  // Beside the mark, where there is always room, so that neither covers the other
  flag: { position: 'absolute', left: 21, top: -7 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 10, marginTop: 14 },
  meaning: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
