import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { trackingLabels } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { Section } from '../look/Section';
import { coral, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodOf } from '../periods/period';
import { periodInWords } from '../periods/words';
import { useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from '../plan/day';
import { useHistory } from '../reports/useHistory';
import { useSettings } from '../settings/useSettings';
import { goalKeysOf, goalsOf, pastPeriodsOf, type GoalKey } from './goal';
import { GoalRow, metOrNot } from './GoalRow';
import { amountsOf, progressOf, type GoalProgress } from './progress';
import { goalNames, useGoalInWords } from './useGoalInWords';
import { useGoals } from './useGoals';

/** How many past periods of a Goal are listed before the user asks for more. */
const LATEST = 4;

/** Everything about the Goals of one Exercise: how they are going, setting them, and how they went before. */
export function GoalsSection({ exerciseId }: { exerciseId: number }) {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const { goals } = useGoals();
  const { exercises } = useExercises();
  const { weekStart } = useSettings().settings;
  const today = dayOf(useToday());
  const history = useHistory(today);

  const all = useMemo(
    () =>
      goalKeysOf(goals, exerciseId).map((key) => {
        const amounts = amountsOf(history, key);
        const period = periodOf(key.every, today, weekStart);
        return {
          key,
          current: goalsOf(goals, period)
            .filter((goal) => goal.exerciseId === exerciseId && goal.type === key.type)
            .map((goal) => progressOf(goal, period, amounts)),
          past: pastPeriodsOf(goals, key, today, weekStart).map(({ goal, period }) => progressOf(goal, period, amounts)),
        };
      }),
    [goals, exerciseId, history, today, weekStart],
  );
  const current = all.flatMap((each) => each.current);
  const past = all.filter((each) => each.past.length > 0);
  const isInLibrary = exercises.some(({ id }) => id === exerciseId);
  if (!isInLibrary && past.length === 0) return null;

  return (
    <>
      {isInLibrary && (
        <Section title="Goals">
          {current.length === 0 && (
            <Words size={16} color={colors.quietText} style={styles.note}>
              Choose how much you want to do in a week, a month or a year, and see how far you are.
            </Words>
          )}
          {current.map((progress) => (
            <GoalRow
              key={nameOf(progress.goal)}
              title={goalNames[progress.goal.every]}
              progress={progress}
              hint="Opens it to change or delete"
              onPress={() => {
                const { every, type } = progress.goal;
                navigate('GoalForm', { exerciseId, goal: { every, type } });
              }}
            />
          ))}
          <View style={styles.set}>
            <Button label="Set a goal" onPress={() => navigate('GoalForm', { exerciseId })} />
          </View>
        </Section>
      )}
      {past.length > 0 && (
        <Section title="Past goals">
          {past.map(({ key, past }) => (
            <PastPeriods key={nameOf(key)} goal={key} periods={past} today={today} />
          ))}
        </Section>
      )}
    </>
  );
}

/** "Weekly, reps" */
const nameOf = ({ every, type }: Pick<GoalKey, 'every' | 'type'>) =>
  `${goalNames[every]}, ${trackingLabels[type].toLowerCase()}`;

function PastPeriods({ goal, periods, today }: { goal: GoalKey; periods: GoalProgress[]; today: Day }) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? periods : periods.slice(0, LATEST);
  return (
    <View style={styles.past}>
      <Words size={17} weight="bold">
        {nameOf(goal)}
      </Words>
      {shown.map((progress) => (
        <PastPeriod key={progress.period.first} progress={progress} today={today} />
      ))}
      {shown.length < periods.length && (
        <View style={styles.more}>
          <Button label={`Show earlier ${goal.every}s`} onPress={() => setShowsAll(true)} />
        </View>
      )}
    </View>
  );
}

function PastPeriod({ progress, today }: { progress: GoalProgress; today: Day }) {
  const colors = useColors();
  const { amounts } = useGoalInWords();
  const { period, isReached } = progress;
  const dates = periodInWords(period, today);
  const result = metOrNot(progress);
  return (
    <View
      accessible
      accessibilityLabel={`${dates}, ${amounts(progress)}, ${result.toLowerCase()}`}
      style={styles.period}
    >
      <View style={[styles.mark, isReached ? styles.met : { borderColor: colors.handle }]}>
        <Words size={16} weight="bold" color={isReached ? ink : colors.quietText} maxFontSizeMultiplier={1}>
          {isReached ? '✓' : '–'}
        </Words>
      </View>
      <View style={styles.words}>
        <Words size={17} weight="semiBold">
          {dates}
        </Words>
        <Words size={15} color={colors.quietText}>
          {amounts(progress)}
        </Words>
      </View>
      <Words size={16} weight="semiBold">
        {result}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 6, marginLeft: 4, lineHeight: 23 },
  set: { marginTop: 18 },
  past: { marginTop: 12, marginHorizontal: 4 },
  more: { marginTop: 10 },
  period: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 6 },
  mark: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  met: { borderColor: coral, backgroundColor: coral },
  words: { flex: 1 },
});
