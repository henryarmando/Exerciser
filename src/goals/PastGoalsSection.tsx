import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { trackingLabels } from '../exercises/exercise';
import { Button } from '../look/Button';
import { Section } from '../look/Section';
import { coral, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodInWords } from '../periods/words';
import { useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from '../plan/day';
import { sessionsOf } from '../reports/totals';
import { useHistory } from '../reports/useHistory';
import { useSettings } from '../settings/useSettings';
import { goalKeysOf, pastPeriodsOf, type GoalKey } from './goal';
import { metOrNot } from './GoalRow';
import { goalProgressIn, type GoalProgress } from './progress';
import { goalNames, useGoalInWords } from './useGoalInWords';
import { useGoals } from './useGoals';

/** How many past periods of a Goal are listed before the user asks for more. */
const LATEST = 4;

/** Every period that is over in which an Exercise had a Goal, met or not met. Also after either was deleted. */
export function PastGoalsSection({ exerciseId }: { exerciseId: number }) {
  const { goals } = useGoals();
  const { weekStart } = useSettings().settings;
  const today = dayOf(useToday());
  const history = useHistory(today);
  const past = useMemo(() => {
    const sessions = sessionsOf(history, exerciseId);
    return goalKeysOf(goals, exerciseId).flatMap((key) => {
      const periods = pastPeriodsOf(goals, key, today, weekStart);
      if (periods.length === 0) return [];
      return [{ key, periods: periods.map(({ goal, period }) => goalProgressIn(period, goal, sessions)) }];
    });
  }, [goals, exerciseId, history, today, weekStart]);
  if (past.length === 0) return null;
  return (
    <Section title="Past goals">
      {past.map(({ key, periods }) => (
        <PastPeriods key={nameOf(key)} goal={key} periods={periods} today={today} />
      ))}
    </Section>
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
        <Words size={17} weight="semiBold" maxFontSizeMultiplier={1.35}>
          {dates}
        </Words>
        <Words size={15} color={colors.quietText}>
          {amounts(progress)}
        </Words>
      </View>
      <Words size={16} weight="semiBold" maxFontSizeMultiplier={1.35}>
        {result}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  past: { marginTop: 12, marginHorizontal: 4 },
  more: { marginTop: 10 },
  period: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 6 },
  mark: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  met: { borderColor: coral, backgroundColor: coral },
  words: { flex: 1 },
});
