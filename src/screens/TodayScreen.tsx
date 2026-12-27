import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';

import { roughDuration } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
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
import { hasResults, type Session } from '../session/session';
import { useSession } from '../session/SessionContext';
import { StreakPill } from '../streak/StreakPill';
import { useStreak } from '../streak/useStreak';
import { WorkoutList } from './WorkoutList';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function TodayScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const today = useToday();
  const day = dayOf(today);
  const { workout } = usePlan(day);
  const { data } = useSavedData();
  const { amountInWords } = useAmounts();
  const { session, start } = useSession();
  const streak = useStreak(day);
  const isPlanned = workout !== undefined;
  const done = data.sessions[day];

  function doneInWords({ duration, endedEarly }: Session) {
    const time = amountInWords({ type: 'time', amount: duration });
    return endedEarly
      ? `You ended today's workout early, after ${time}. What you did still counts.`
      : `✓ Today's workout is done, in ${time}.`;
  }

  async function startWorkout() {
    if (await start(day)) navigate('Session', { day });
  }

  function footer() {
    // Maybe one from before midnight, or of a plan that has been emptied since
    if (session) {
      return <Button label="Return to workout" kind="main" onPress={() => navigate('Session', { day: session.day })} />;
    }
    if (!isPlanned) {
      return <Button label="Add exercise" kind="main" onPress={() => navigate('ChooseExercise', { day })} />;
    }
    // Nothing is lost by starting again after one in which nothing was done
    if (!done || !hasResults(done)) return <Button label="Start workout" kind="main" onPress={startWorkout} />;
    return (
      <Words size={17} weight="semiBold" style={styles.done}>
        {doneInWords(done)}
      </Words>
    );
  }

  return (
    <TabScreen
      title={WEEKDAYS[today.getDay()]}
      subtitle={workout ? workoutSummary(workout) : `${today.getDate()} ${MONTHS[today.getMonth()]}`}
      action={<StreakPill streak={streak} />}
      footer={footer()}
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
  done: { textAlign: 'center', lineHeight: 23, paddingVertical: 14 },
  welcome: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 34, padding: 10, paddingLeft: 24 },
  welcomeText: { flex: 1, lineHeight: 21 },
  gotIt: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
