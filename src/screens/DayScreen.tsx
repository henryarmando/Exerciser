import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { roughDuration } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { DayMark } from '../calendar/DayMark';
import { dayStateOf, dayStates } from '../calendar/dayState';
import { useSavedData } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { EmptyState } from '../look/EmptyState';
import { Section } from '../look/Section';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dateInWords, dayOf, WEEKDAYS, weekdayOf } from '../plan/day';
import { estimateSeconds } from '../plan/estimate';
import { timeInWords } from '../plan/timeOfDay';
import { usePlan } from '../plan/usePlan';
import { useSession } from '../session/SessionContext';
import { DayResults } from './DayResults';
import { useFutureDaysQuestion } from './FutureDaysQuestion';
import { PastWorkout } from './PastWorkout';
import { WorkoutList } from './WorkoutList';

/** What was planned for a day and what was done. Today and later days can be planned here too. */
export function DayScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Day'>) {
  const { day } = route.params;
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();
  const today = dayOf(useToday());
  const { data } = useSavedData();
  const { workout, isOver } = usePlan(day);
  const { question, onArrange } = useFutureDaysQuestion(day);
  const { session: current } = useSession();
  const { amountInWords } = useAmounts();
  const state = dayStateOf(data, day, today);
  const session = data.sessions[day];
  // The Session has its own copy of what was planned, which later changes to the plan leave alone
  const planned = session?.items ?? workout?.items;
  const year = day.slice(0, 4);

  function footer() {
    if (current?.day === day) {
      return <Button label="Return to workout" kind="main" onPress={() => navigation.navigate('Session', { day })} />;
    }
    if (workout || isOver) return null;
    return <Button label="Add exercise" kind="main" onPress={() => navigation.navigate('ChooseExercise', { day })} />;
  }

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}>
      <TabScreen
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
        {state === 'nothing' ? (
          <EmptyState
            icon="calendar"
            tint={tints.legs}
            title="Nothing planned"
            message={isOver ? 'You had no workout this day.' : 'Leave it free, or add an exercise to plan a workout.'}
          />
        ) : (
          <View style={styles.state}>
            <DayMark state={state} size={44} />
            <Words size={26} weight="bold" style={styles.stateName}>
              {dayStates[state]}
            </Words>
          </View>
        )}
        {planned && (
          <View style={styles.durations}>
            <Duration name="Planned duration" value={roughDuration(estimateSeconds(planned))} />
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
              onCorrect={({ id }) => navigation.navigate('CorrectResult', { day, itemId: id })}
            />
          </Section>
        )}
        {workout && (
          <Section title={isOver ? 'What was planned' : 'Your plan'}>
            <Words size={17} color={colors.quietText} style={styles.time}>
              {workout.time ? `At ${timeInWords(workout.time)}` : 'Any time'}
            </Words>
            {isOver ? <PastWorkout items={workout.items} /> : <WorkoutList day={day} onArrange={onArrange} />}
          </Section>
        )}
      </TabScreen>
    </View>
  );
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
  fill: { flex: 1 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  stateName: { flex: 1, letterSpacing: -0.5 },
  durations: { flexDirection: 'row', gap: 16, marginBottom: 28, marginLeft: 4 },
  duration: { flex: 1, gap: 2 },
  time: { marginLeft: 4, marginTop: 2, marginBottom: 12 },
});
