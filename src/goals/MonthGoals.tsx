import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { isIn, periodOf, type Period } from '../periods/period';
import type { Day } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import type { Session } from '../session/session';
import { useSettings } from '../settings/useSettings';
import { GoalFlag } from './GoalFlag';
import { goalKeysOf, goalsOf, isSameGoal } from './goal';
import { goalProgressIn } from './progress';
import { periodsDuring } from './reachedDays';
import { useGoalInWords } from './useGoalInWords';
import { useGoals } from './useGoals';

/**
 * Under a month in the calendar: how its monthly Goals went, and its weekly ones. In the month that
 * is going on, the weekly ones are about this week. A month still to come has nothing to say.
 */
export function MonthGoals({ month, sessions, today }: { month: Period; sessions: Session[]; today: Day }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const { goals } = useGoals();
  const { find } = useExercises();
  const { weekStart } = useSettings().settings;
  const { amounts } = useGoalInWords();
  if (month.first > today) return null;
  const isNow = isIn(month, today);
  const progressOf = (period: Period) =>
    goalsOf(goals, period).map((goal) => goalProgressIn(period, goal, sessionsOf(sessions, goal.exerciseId)));

  // A week belongs to the month it ends in, so that none counts twice
  const weeks = periodsDuring(month, 'week', weekStart).filter(({ last }) => isIn(month, last)).map(progressOf);
  const weekly = isNow
    ? progressOf(periodOf('week', today, weekStart)).map((progress) => ({
        ...progress,
        words: `${amounts(progress)} this week`,
      }))
    : [...new Set(weeks.flat().map(({ goal }) => goal.exerciseId))]
        .flatMap((id) => goalKeysOf(goals, id).filter(({ every }) => every === 'week'))
        .flatMap((key) => {
          const all = weeks.flat().filter(({ goal }) => isSameGoal(goal, key));
          const met = all.filter(({ isReached }) => isReached).length;
          const words = `Met in ${met} of ${all.length} ${all.length === 1 ? 'week' : 'weeks'}`;
          return all.length > 0 ? [{ goal: all[0].goal, isReached: met === all.length, words }] : [];
        });
  const monthly = progressOf(month).map((progress) => ({
    ...progress,
    words: `${amounts(progress)} ${isNow ? 'this month' : 'in the month'}`,
  }));
  const rows = [...weekly, ...monthly].map((row) => ({ ...row, name: find(row.goal.exerciseId).name }));
  if (rows.length === 0) return null;

  return (
    <View style={styles.goals}>
      <Section title="Goals">
        {rows.map(({ goal, isReached, words, name }) => (
          <Pressable
            key={`${goal.exerciseId} ${goal.every} ${goal.type}`}
            accessibilityRole="button"
            accessibilityLabel={`${name}, ${words}${isReached ? ', reached' : ''}`}
            accessibilityHint="Opens your goals"
            onPress={() => navigate('Tabs', { screen: 'Goals' })}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
          >
            <GoalFlag isReached={isReached} size={24} />
            <View style={styles.words}>
              <Words size={17} weight="bold">
                {name}
              </Words>
              <Words size={15} color={colors.quietText}>
                {words}
              </Words>
            </View>
          </Pressable>
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  goals: { marginTop: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, marginHorizontal: 4, paddingVertical: 4 },
  words: { flex: 1 },
});
