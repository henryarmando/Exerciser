import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Screens } from '../App';
import { TRACKING_TYPES } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { GoalsSection } from '../goals/GoalsSection';
import { PastGoalsSection } from '../goals/PastGoalsSection';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { categoryTints, useColors } from '../look/theme';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { PeriodPicker } from '../reports/PeriodPicker';
import { sessionsIn, sessionsOf, totalOf } from '../reports/totals';
import { useHistory } from '../reports/useHistory';
import { usePeriod } from '../reports/usePeriod';
import { TotalChart, WeightChart } from './ExerciseCharts';
import { ExerciseHistory } from './ExerciseHistory';
import { PersonalBests } from './PersonalBests';

/** Growth compares weeks, months and years. A single day has its place in the week's chart. */
const KINDS = ['week', 'month', 'year'] as const;

/** How one Exercise is going, also after it was deleted: a section for each thing there is to say. */
export function ExerciseReportScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ExerciseReport'>) {
  const { exerciseId, period: opened } = route.params;
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const today = dayOf(useToday());
  const { exercises, find } = useExercises();
  const exercise = find(exerciseId);
  const everything = useHistory(today);
  const history = useMemo(() => sessionsOf(everything, exerciseId), [everything, exerciseId]);
  const shown = usePeriod(today, opened && { ...opened, kind: opened.kind === 'day' ? 'week' : opened.kind });
  const { period } = shown;

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}>
      <TabScreen
        title={exercise.name}
        subtitle={exercises.includes(exercise) ? exercise.category : 'No longer in your library'}
        action={<Button label="Back" kind="header" onPress={navigation.goBack} />}
      >
        {/* Their own time, whatever period is looked at, and also before anything was done */}
        <GoalsSection exerciseId={exerciseId} />
        {history.length === 0 ? (
          <EmptyState
            icon="reports"
            tint={categoryTints[exercise.category]}
            title="Nothing done yet"
            message="Once you do this exercise, you'll see its charts, how it compares with before, and your personal bests here."
          />
        ) : (
          <>
            <PeriodPicker shown={shown} today={today} oldest={history[0].day} kinds={KINDS} />
            {/* Everything is new in another period, so the charts grow again */}
            <View key={`${period.kind} ${period.first}`}>
              {TRACKING_TYPES.filter((type) => totalOf(history, type) > 0).map((type) => (
                <TotalChart key={type} type={type} history={history} period={period} today={today} />
              ))}
              <WeightChart history={history} period={period} today={today} />
              <PersonalBests history={history} today={today} />
              <ExerciseHistory sessions={sessionsIn(history, period)} today={today} />
            </View>
          </>
        )}
        <PastGoalsSection exerciseId={exerciseId} />
      </TabScreen>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
