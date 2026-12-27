import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { GOAL_PERIODS, goalsOf } from '../goals/goal';
import { GoalRow } from '../goals/GoalRow';
import { goalProgressIn } from '../goals/progress';
import { useGoals } from '../goals/useGoals';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { Section } from '../look/Section';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodOf } from '../periods/period';
import { howLongAgo } from '../periods/words';
import { useToday } from '../phone/PhoneContext';
import { dayOf, daysBetween } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import { useHistory } from '../reports/useHistory';
import { useSettings } from '../settings/useSettings';
import { plural } from '../text';

/** Every Goal there is now, by when it starts again. Each opens to be changed or deleted. */
export function GoalsScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const { goals } = useGoals();
  const { find } = useExercises();
  const { weekStart } = useSettings().settings;
  const today = dayOf(useToday());
  const history = useHistory(today);

  const groups = GOAL_PERIODS.map((kind) => {
    const period = periodOf(kind, today, weekStart);
    const rows = goalsOf(goals, period)
      .map((goal) => ({
        name: find(goal.exerciseId).name,
        progress: goalProgressIn(period, goal, sessionsOf(history, goal.exerciseId)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { period, rows };
  }).filter(({ rows }) => rows.length > 0);
  const all = groups.flatMap(({ rows }) => rows);
  const reached = all.filter(({ progress }) => progress.isReached).length;

  return (
    <TabScreen
      title="Goals"
      subtitle={all.length === 0 ? 'What you want to reach' : `${reached} of ${all.length} reached`}
      footer={<Button label="Add goal" kind="main" onPress={() => navigate('ChooseGoalExercise')} />}
    >
      {all.length === 0 && (
        <EmptyState
          icon="goals"
          tint={tints.abdomen}
          title="No goals yet"
          message="Choose an exercise and how much of it you want to do in a week, a month or a year."
        />
      )}
      {groups.map(({ period, rows }) => {
        const left = daysBetween(today, period.last);
        return (
          <Section key={period.kind} title={howLongAgo(period, today)}>
            <Words size={15} color={colors.quietText} style={styles.left}>
              {left === 0 ? 'Ends today' : `${plural(left + 1, 'day')} left`}
            </Words>
            {rows.map(({ name, progress }) => {
              const { exerciseId, every, type } = progress.goal;
              return (
                <GoalRow
                  key={`${exerciseId} ${type}`}
                  title={name}
                  progress={progress}
                  hint="Opens it to change or delete"
                  onPress={() => navigate('GoalForm', { exerciseId, goal: { every, type } })}
                />
              );
            })}
          </Section>
        );
      })}
    </TabScreen>
  );
}

const styles = StyleSheet.create({ left: { marginLeft: 4 } });
