import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';

import { roughDuration } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { DayMark } from '../calendar/DayMark';
import { dayStates } from '../calendar/dayState';
import { useSavedData } from '../data/SavedDataContext';
import { GoalFlag } from '../goals/GoalFlag';
import { GoalsReached } from '../goals/GoalsReached';
import { goalsReachedDuring } from '../goals/reachedDays';
import { useGoals } from '../goals/useGoals';

import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { Section } from '../look/Section';
import { OverTabsScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dateInWords, dayOf, WEEKDAYS, weekdayOf, type Day } from '../plan/day';
import { estimateSeconds } from '../plan/estimate';
import { timeInWords } from '../plan/timeOfDay';
import { usePlan } from '../plan/usePlan';
import { useHistory } from '../reports/useHistory';
import { canLogByHand } from '../session/handLog';
import { sessionIn } from '../session/session';
import { useSession } from '../session/SessionContext';
import { DayResults } from './DayResults';
import { useFutureDaysQuestion } from './FutureDaysQuestion';
import { PastWorkout } from './PastWorkout';
import { useDayWorkouts } from './useDayWorkouts';
import { WorkoutList } from './WorkoutList';

/** What was planned for a day and what was done. Today and later days can be planned here too. */
export function DayScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Day'>) {
  const { day } = route.params;
  const colors = useColors();
  const today = dayOf(useToday());
  const { data } = useSavedData();
  const { slot, state, choices, areAllDone, freeSlot, addAnother } = useDayWorkouts(day);
  const { workout, isOver } = usePlan(day, slot);
  const { question, onArrange } = useFutureDaysQuestion(day, slot);
  const { session: current } = useSession();
  const { amountInWords } = useAmounts();
  const session = sessionIn(data.sessions, day, slot);
  // One in which nothing was done can be started again
  const isDone = session !== undefined && state !== 'planned';
  // The Session has its own copy of what was planned, which later changes to the plan leave alone
  // unless it was logged by hand, when it only holds what was done
  const planned = session && !session.handLogged ? session.items : workout?.items;
  const year = day.slice(0, 4);

  function footer() {
    if (current?.day === day) {
      return <Button label="Return to workout" kind="main" onPress={() => navigation.navigate('Session', { day, slot: current.slot })} />;
    }
    const canAdd = !workout && !session && !isOver;
    const canLog = canLogByHand(data, day, slot, today);
    if (!canAdd && !canLog) return null;
    return (
      <>
        {canAdd && (
          <Button label="Add exercise" kind="main" onPress={() => navigation.navigate('ChooseExercise', { day, slot })} />
        )}
        {canLog && (
          <Button
            label="Log by hand"
            kind={isOver ? 'main' : 'quiet'}
            onPress={() => navigation.navigate('HandLog', { day, slot })}
          />
        )}
      </>
    );
  }

  return (
    <OverTabsScreen
      title={WEEKDAYS[weekdayOf(day)]}
      subtitle={today.startsWith(year) ? dateInWords(day) : `${dateInWords(day)} ${year}`}
      action={<Button label="Back" kind="header" onPress={navigation.goBack} />}
      footer={
        question ? (
          <>
            {question}
            {footer()}
          </>
        ) : (
          footer()
        )
      }
    >
      <GoalsReached />
      <ReachedThatDay day={day} today={today} />
      {choices}
      {state === 'nothing' ? (
        <EmptyState
          icon="calendar"
          tint={tints.legs}
          title={choices ? 'Another workout' : 'Nothing planned'}
          message={isOver ? 'If you exercised without the app, you can still log it.' : 'Leave it free, or add an exercise to plan a workout.'}
        />
      ) : (
        <View style={styles.state}>
          <DayMark state={state} size={44} />
          <View style={styles.stateWords}>
            <Words size={26} weight="bold" style={styles.stateName}>
              {dayStates[state]}
            </Words>
            {session?.handLogged && (
              <Words size={16} color={colors.quietText}>
                Logged by hand
              </Words>
            )}
          </View>
        </View>
      )}
      {(planned || session) && (
        <View style={styles.durations}>
          {planned && <Duration name="Planned duration" value={roughDuration(estimateSeconds(planned))} />}
          {session && (
            <Duration
              name="Actual duration"
              value={amountInWords({ type: 'time', amount: session.duration }) || '0 seconds'}
            />
          )}
        </View>
      )}
      {session && (
        <Section title="What you did">
          <DayResults
            session={session}
            onCorrect={({ id }) =>
              session.handLogged
                ? navigation.navigate('HandLog', { day, slot })
                : navigation.navigate('CorrectResult', { day, slot, itemId: id })
            }
          />
          {session.handLogged && (
            <View style={styles.edit}>
              <Button label="Edit session" onPress={() => navigation.navigate('HandLog', { day, slot })} />
            </View>
          )}
        </Section>
      )}
      {workout && (
        <Section title={isOver ? 'What was planned' : 'Your plan'}>
          <Words size={17} color={colors.quietText} style={styles.time}>
            {workout.time ? `At ${timeInWords(workout.time)}` : 'Any time'}
          </Words>
          {isOver || isDone ? (
            <PastWorkout items={workout.items} />
          ) : (
            <WorkoutList key={slot} day={day} slot={slot} onArrange={onArrange} onAddAnother={addAnother} />
          )}
        </Section>
      )}
      {isDone && !isOver && <Button label="Add another workout" onPress={addAnother} />}
      {isOver && areAllDone && state !== 'nothing' && (
        <Button label="Log another workout" onPress={() => navigation.navigate('HandLog', { day, slot: freeSlot })} />
      )}
    </OverTabsScreen>
  );
}

/** The Goals that what was done on this day completed. */
function ReachedThatDay({ day, today }: { day: Day; today: Day }) {
  const { goals } = useGoals();
  const { find } = useExercises();
  const { weekStart } = useSavedData().data.settings;
  const { totalInWords } = useAmounts();
  const history = useHistory(today);
  const reached = goalsReachedDuring({ first: day, last: day }, goals, history, weekStart).get(day) ?? [];
  return reached.map(({ goal }) => (
    <View key={`${goal.exerciseId} ${goal.every} ${goal.type}`} accessible style={styles.reached}>
      <GoalFlag isReached size={24} />
      <Words size={17} weight="semiBold" style={styles.stateWords}>
        Goal reached: {find(goal.exerciseId).name}, {totalInWords(goal)} in a {goal.every}
      </Words>
    </View>
  ));
}

function Duration({ name, value }: { name: string; value: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${name}, ${value}`} style={styles.duration}>
      <Words size={15} color={colors.quietText}>
        {name}
      </Words>
      <Words size={18} weight="semiBold">
        {value}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  reached: { flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4, marginBottom: 14 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  stateWords: { flex: 1 },
  stateName: { letterSpacing: -0.5 },
  edit: { marginTop: 10 },
  durations: { flexDirection: 'row', gap: 16, marginBottom: 28, marginLeft: 4 },
  duration: { flex: 1, gap: 2 },
  time: { marginLeft: 4, marginTop: 2, marginBottom: 12 },
});
