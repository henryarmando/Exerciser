import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { Screens } from '../App';
import { useExercises } from '../exercises/useExercises';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { Period } from '../periods/period';
import type { Day } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import type { Session } from '../session/session';
import { goalsOf } from './goal';
import { GoalRow } from './GoalRow';
import { goalProgressIn } from './progress';
import { useGoals } from './useGoals';

/** How the Goals for the week, month or year being looked at are going, or went. A day has none. */
export function PeriodGoals({ sessions, period, today }: { sessions: Session[]; period: Period; today: Day }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const { goals } = useGoals();
  const { find } = useExercises();
  const isOver = period.last < today;
  const rows = goalsOf(goals, period)
    .map((goal) => ({
      exercise: find(goal.exerciseId),
      progress: goalProgressIn(period, goal, sessionsOf(sessions, goal.exerciseId)),
    }))
    .sort((a, b) => a.exercise.name.localeCompare(b.exercise.name));
  const isNew = goals.length === 0 && period.kind !== 'day' && !isOver;
  if (rows.length === 0 && !isNew) return null;
  return (
    <Section title="Goals">
      {isNew && (
        <Words size={16} color={colors.quietText} style={{ marginTop: 6, marginLeft: 4, lineHeight: 23 }}>
          No goals yet. To set one, open an exercise in Exercises and tap "Goals and progress".
        </Words>
      )}
      {rows.map(({ exercise, progress }) => (
        <GoalRow
          key={`${exercise.id} ${progress.goal.type}`}
          title={exercise.name}
          progress={progress}
          isOver={isOver}
          hint="Opens the exercise and all its goals"
          onPress={() => navigate('ExerciseReport', { exerciseId: exercise.id, period })}
        />
      ))}
    </Section>
  );
}
