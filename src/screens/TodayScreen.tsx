import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { GoalsReached } from '../goals/GoalsReached';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dateInWords, dayOf, WEEKDAYS } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import { workoutSummary } from '../plan/workoutSummary';
import { hasResults, type Session } from '../session/session';
import { useSession } from '../session/SessionContext';
import { StreakPill } from '../streak/StreakPill';
import { useStreak } from '../streak/useStreak';
import { useFutureDaysQuestion } from './FutureDaysQuestion';
import { WorkoutList } from './WorkoutList';

export function TodayScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const today = useToday();
  const day = dayOf(today);
  const { workout } = usePlan(day);
  const { question, onArrange } = useFutureDaysQuestion(day);
  const { data } = useSavedData();
  const { amountInWords } = useAmounts();
  const { session, start } = useSession();
  const streak = useStreak(day);
  const isPlanned = workout !== undefined;
  const isFirstTime = [data.workouts, data.repeatingItems, data.sessions].every((all) => Object.keys(all).length === 0);
  const stored = data.sessions[day];
  // Nothing is lost by starting again after one in which nothing was done
  const done = stored && hasResults(stored) ? stored : undefined;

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
    if (done) {
      return (
        <Words size={17} weight="semiBold" style={styles.done}>
          {doneInWords(done)}
        </Words>
      );
    }
    if (!isPlanned) {
      return <Button label="Add exercise" kind="main" onPress={() => navigate('ChooseExercise', { day })} />;
    }
    return <Button label="Start workout" kind="main" onPress={startWorkout} />;
  }

  return (
    <TabScreen
      title={WEEKDAYS[today.getDay()]}
      subtitle={workout ? workoutSummary(workout) : dateInWords(day)}
      action={<StreakPill streak={streak} />}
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
      {isPlanned ? (
        <WorkoutList key={day} day={day} onArrange={onArrange} />
      ) : (
        <EmptyState
          icon="today"
          tint={tints.chest}
          title={done ? 'Done for today' : 'Nothing planned today'}
          message={
            done
              ? 'Well done. Open today in the calendar to see what you did.'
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
  done: { textAlign: 'center', lineHeight: 23, paddingVertical: 14 },
  welcome: { marginTop: 4, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 34, padding: 10, paddingLeft: 24 },
  welcomeText: { flex: 1, lineHeight: 21 },
  gotIt: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
