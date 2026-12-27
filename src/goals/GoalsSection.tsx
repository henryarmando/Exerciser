import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodOf } from '../periods/period';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import { useHistory } from '../reports/useHistory';
import { useSettings } from '../settings/useSettings';
import { goalKeysOf, goalsOf, isSameGoal } from './goal';
import { GoalRow } from './GoalRow';
import { goalProgressIn } from './progress';
import { goalNames } from './useGoalInWords';
import { useGoals } from './useGoals';

/** How the Goals of one Exercise are going now, and where to set them. A deleted Exercise has none. */
export function GoalsSection({ exerciseId }: { exerciseId: number }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const { goals } = useGoals();
  const { exercises } = useExercises();
  const { weekStart } = useSettings().settings;
  const today = dayOf(useToday());
  const history = sessionsOf(useHistory(today), exerciseId);
  if (!exercises.some(({ id }) => id === exerciseId)) return null;

  const current = goalKeysOf(goals, exerciseId).flatMap((key) => {
    const period = periodOf(key.every, today, weekStart);
    const goal = goalsOf(goals, period).find((each) => isSameGoal(each, key));
    return goal ? [goalProgressIn(period, goal, history)] : [];
  });
  return (
    <Section title="Goals">
      {current.length === 0 && (
        <Words size={16} color={colors.quietText} style={styles.note}>
          Choose how much you want to do in a week, a month or a year, and see how far you are.
        </Words>
      )}
      {current.map((progress) => {
        const { every, type } = progress.goal;
        return (
          <GoalRow
            key={`${every} ${type}`}
            title={goalNames[every]}
            progress={progress}
            hint="Opens it to change or delete"
            onPress={() => navigate('GoalForm', { exerciseId, goal: { every, type } })}
          />
        );
      })}
      <View style={styles.set}>
        <Button label="Set a goal" onPress={() => navigate('GoalForm', { exerciseId })} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 6, marginLeft: 4, lineHeight: 23 },
  set: { marginTop: 18 },
});
