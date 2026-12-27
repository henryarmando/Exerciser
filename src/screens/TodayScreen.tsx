import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { roughDuration } from '../amounts/amounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { estimateSeconds } from '../plan/estimate';
import { timeInWords } from '../plan/timeOfDay';
import { usePlan } from '../plan/usePlan';
import type { Workout } from '../plan/workout';
import { WorkoutList } from './WorkoutList';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Doing a Workout comes in a later version. Until then, the button says so. */
const NOT_YET = "Guided workouts aren't ready yet. For now, follow your list from top to bottom.";

export function TodayScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const today = useToday();
  const day = dayOf(today);
  const { workout } = usePlan(day);
  const { data } = useSavedData();
  const [hasTriedToStart, setHasTriedToStart] = useState(false);
  const isPlanned = workout !== undefined;

  return (
    <TabScreen
      title={WEEKDAYS[today.getDay()]}
      subtitle={workout ? workoutSummary(workout) : `${today.getDate()} ${MONTHS[today.getMonth()]}`}
      footer={
        isPlanned ? (
          <>
            {hasTriedToStart && (
              <Words accessibilityRole="alert" size={16} weight="semiBold" style={styles.notYet}>
                {NOT_YET}
              </Words>
            )}
            <Button label="Start workout" kind="main" onPress={() => setHasTriedToStart(true)} />
          </>
        ) : (
          <Button label="Add exercise" kind="main" onPress={() => navigate('ChooseExercise', { day })} />
        )
      }
    >
      {isPlanned ? (
        <WorkoutList key={day} day={day} />
      ) : (
        <EmptyState
          icon="today"
          tint={tints.chest}
          title="Nothing planned today"
          message="Enjoy the rest, or add an exercise to start a workout for today."
        />
      )}
      {!data.welcomeDismissed && <Welcome />}
    </TabScreen>
  );
}

/** "Any time, about 33 minutes" */
function workoutSummary({ time, items }: Workout) {
  return `${time ? timeInWords(time) : 'Any time'}, ${roughDuration(estimateSeconds(items))}`;
}

function Welcome() {
  const colors = useColors();
  const { save } = useSavedData();
  return (
    <View style={[styles.welcome, { backgroundColor: colors.softGround }]}>
      <Words size={16} style={styles.welcomeText}>
        Welcome. Everything you plan and do stays on this phone.
      </Words>
      <Pressable
        accessibilityRole="button"
        onPress={() => save({ welcomeDismissed: true })}
        style={[styles.gotIt, { backgroundColor: colors.text }]}
      >
        <Words size={16} weight="bold" color={colors.ground}>
          Got it
        </Words>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notYet: { textAlign: 'center', lineHeight: 21 },
  welcome: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 34, padding: 10, paddingLeft: 24 },
  welcomeText: { flex: 1, lineHeight: 21 },
  gotIt: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
