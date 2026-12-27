import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { GoalsReached } from '../goals/GoalsReached';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { Icon } from '../look/Icon';
import { TabScreen } from '../look/TabScreen';
import { ink, tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dateInWords, dayOf, WEEKDAYS } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import { workoutSummary } from '../plan/workoutSummary';
import { hasResults, sessionIn, type Session } from '../session/session';
import { useSession } from '../session/SessionContext';
import { capitalised } from '../text';
import { StreakPill } from '../streak/StreakPill';
import { useStreak } from '../streak/useStreak';
import { useFutureDaysQuestion } from './FutureDaysQuestion';
import { useDayWorkouts } from './useDayWorkouts';
import { WorkoutList } from './WorkoutList';

export function TodayScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const today = useToday();
  const day = dayOf(today);
  const { slot, choices, hasSeveral, areAllDone, addAnother } = useDayWorkouts(day);
  const { workout } = usePlan(day, slot);
  const { question, onArrange } = useFutureDaysQuestion(day, slot);
  const { data } = useSavedData();
  const { amountInWords } = useAmounts();
  const { session, start } = useSession();
  const streak = useStreak(day);
  const isPlanned = workout !== undefined;
  const isFirstTime = [data.sessions, ...data.plans.flatMap(({ workouts, repeatingItems }) => [workouts, repeatingItems])].every(
    (all) => Object.keys(all).length === 0,
  );
  const stored = sessionIn(data.sessions, day, slot);
  // Nothing is lost by starting again after one in which nothing was done
  const done = stored && hasResults(stored) ? stored : undefined;

  function doneInWords({ duration, endedEarly }: Session) {
    const time = amountInWords({ type: 'time', amount: duration });
    const which = hasSeveral ? 'this' : "today's";
    return endedEarly
      ? `You ended ${which} workout early, after ${time}. What you did still counts.`
      : `✓ ${capitalised(which)} workout is done, in ${time}.`;
  }

  async function startWorkout() {
    if (await start(day, slot)) navigate('Session', { day, slot });
  }

  function footer() {
    // Maybe one from before midnight, or of a plan that has been emptied since
    if (session) {
      return <Button label="Return to workout" kind="main" onPress={() => navigate('Session', { day: session.day, slot: session.slot })} />;
    }
    if (done) {
      return <Button label="Add another workout" onPress={addAnother} />;
    }
    if (!isPlanned) {
      return <Button label="Add exercise" kind="main" onPress={() => navigate('ChooseExercise', { day, slot })} />;
    }
    return <Button label="Start workout" kind="main" onPress={startWorkout} />;
  }

  return (
    <TabScreen
      title={WEEKDAYS[today.getDay()]}
      subtitle={workout ? workoutSummary(workout) : dateInWords(day)}
      action={<StreakPill streak={streak} />}
      corner={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onPress={() => navigate('Tabs', { screen: 'Settings' })}
          style={({ pressed }) => [styles.settings, pressed && { opacity: 0.6 }]}
        >
          <Icon name="settings" size={26} color={ink} />
        </Pressable>
      }
      footer={
        <>
          {question}
          {footer()}
        </>
      }
    >
      {/* First, so that it is never out of sight below */}
      {!data.welcomeDismissed && <Welcome />}
      <GoalsReached />
      {choices}
      {isPlanned && !done ? (
        <WorkoutList key={`${day} ${slot}`} day={day} slot={slot} onArrange={onArrange} onAddAnother={addAnother} />
      ) : (
        <EmptyState
          icon="today"
          tint={tints.chest}
          title={done ? (areAllDone ? 'Done for today' : 'Workout done') : choices ? 'Another workout' : 'Nothing planned today'}
          message={
            done
              ? doneInWords(done)
              : choices
                ? 'Add an exercise to plan it. It gets its own list, time and reminder.'
                : isFirstTime
                ? 'Add an exercise to plan your first workout. Then press "Start workout", and Exerciser guides you through it.'
                : 'Enjoy your rest day, or add an exercise to start a workout for today.'
          }
        />
      )}
    </TabScreen>
  );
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
  settings: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  welcome: { marginTop: 4, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 34, padding: 10, paddingLeft: 24 },
  welcomeText: { flex: 1, lineHeight: 21 },
  gotIt: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
