import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { shortTotalTime, totalSetsInWords, totalTimeInWords } from '../amounts/amounts';
import { PeriodGoals } from '../goals/PeriodGoals';
import { useGoals } from '../goals/useGoals';
import { Button } from '../look/Button';
import { Bars } from '../look/charts/Bars';
import { EmptyState } from '../look/EmptyState';
import { Section } from '../look/Section';
import { TabScreen } from '../look/TabScreen';
import { categoryTints, tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { Period } from '../periods/period';
import { howLongAgo, periodInWords } from '../periods/words';
import { useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from '../plan/day';
import { PeriodColumns } from '../reports/PeriodColumns';
import { PeriodPicker } from '../reports/PeriodPicker';
import { sessionsIn, setsByCategory, workoutsDone, workoutTime } from '../reports/totals';
import { useHistory } from '../reports/useHistory';
import { usePeriod } from '../reports/usePeriod';
import { hasResults, isFinished, type Session } from '../session/session';
import { countExercises } from '../session/words';
import { useStreak } from '../streak/useStreak';
import { ExerciseTotalsList } from './ExerciseTotalsList';

/** With fewer Workouts than this, the charts have little to show yet. */
const ENOUGH = 3;

export function ReportsScreen() {
  const today = dayOf(useToday());
  const history = useHistory(today);
  const shown = usePeriod(today);
  const { period } = shown;
  const sessions = useMemo(() => sessionsIn(history, period), [history, period]);
  const isAnythingDone = sessions.some(hasResults);
  const { goals } = useGoals();
  // A Goal can be older than the first Session
  const [oldest] = [...history.slice(0, 1).map(({ day }) => day), ...goals.map(({ from }) => from)].sort();

  return (
    <TabScreen title="Reports" subtitle="How you're doing">
      {oldest === undefined ? (
        <EmptyState
          icon="reports"
          tint={tints.cardio}
          title="Nothing to report yet"
          message="After your first workout, you'll see your streak, your workout time, what you worked on and each exercise's totals here."
        />
      ) : (
        <>
          <PeriodPicker shown={shown} today={today} oldest={oldest} />
          {isAnythingDone ? (
            // Everything is new in another period, so the charts grow again
            <View key={`${period.kind} ${period.first}`}>
              <Numbers sessions={sessions} period={period} today={today} />
              <PeriodGoals sessions={sessions} period={period} today={today} />
              {period.kind !== 'day' && <TimeChart sessions={sessions} period={period} today={today} />}
              <CategoryBreakdown sessions={sessions} />
              <ExerciseTotalsList sessions={sessions} period={period} />
            </View>
          ) : (
            <View key={`${period.kind} ${period.first}`}>
              <NothingDone period={period} today={today} />
              <PeriodGoals sessions={sessions} period={period} today={today} />
            </View>
          )}
          <EndedEarly key={`${period.kind} ${period.first} ended early`} sessions={sessions} today={today} />
          {workoutsDone(history) < ENOUGH && <JustStarted />}
        </>
      )}
    </TabScreen>
  );
}

interface PartProps {
  sessions: Session[];
  period: Period;
  today: Day;
}

/** Streak, Workouts done and total time. An earlier period shows the Streak there was on its last day. */
function Numbers({ sessions, period, today }: PartProps) {
  const colors = useColors();
  const isNow = period.last >= today;
  const streak = useStreak(isNow ? today : period.last);
  const done = workoutsDone(sessions);
  const time = workoutTime(sessions);
  const hasUnfinished = sessions.filter(hasResults).length > done;
  return (
    <View style={styles.part}>
      <View style={styles.numbers}>
        <Figure
          value={streak === 0 ? 'None' : String(streak)}
          name={isNow ? 'day streak' : 'day streak at the end'}
          spoken={`${isNow ? 'Streak' : 'Streak at the end'}: ${
            streak === 0 ? 'none' : `${streak} ${streak === 1 ? 'workout day' : 'workout days'}`
          }`}
        />
        <Figure
          value={String(done)}
          name={done === 1 ? 'workout done' : 'workouts done'}
          spoken={`Workouts done: ${done}`}
        />
        <Figure value={shortTotalTime(time)} name="total time" spoken={`Total time: ${totalTimeInWords(time)}`} />
      </View>
      {hasUnfinished && (
        <Words size={15} color={colors.quietText} style={styles.note}>
          A workout counts as done once you finish one of its exercises. What you did in the others is still added up.
        </Words>
      )}
    </View>
  );
}

function Figure({ value, name, spoken }: { value: string; name: string; spoken: string }) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={spoken} style={styles.figure}>
      <Words
        size={30}
        weight="bold"
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.value}
      >
        {value}
      </Words>
      <Words size={15} color={colors.quietText} maxFontSizeMultiplier={1.3}>
        {name}
      </Words>
    </View>
  );
}

function TimeChart({ sessions, period, today }: PartProps) {
  return (
    <Section title="Workout time">
      <View style={styles.chart}>
        <PeriodColumns
          title="Workout time"
          period={period}
          today={today}
          valueIn={(part) => workoutTime(sessionsIn(sessions, part))}
          inWords={totalTimeInWords}
        />
      </View>
    </Section>
  );
}

/** Counted in Sets, the one thing that reps, time and distance have in common. */
function CategoryBreakdown({ sessions }: { sessions: Session[] }) {
  const colors = useColors();
  return (
    <Section title="By category">
      <Words size={15} color={colors.quietText} style={styles.note}>
        Counted in sets, because reps, time and distance can't be added together.
      </Words>
      <Bars
        rows={setsByCategory(sessions).map(({ category, sets }) => ({
          name: category,
          tint: categoryTints[category],
          value: sets,
        }))}
        inWords={totalSetsInWords}
      />
    </Section>
  );
}

function NothingDone({ period, today }: { period: Period; today: Day }) {
  const colors = useColors();
  const isNow = period.last >= today;
  return (
    <View style={styles.nothing}>
      <Words size={22} weight="bold" style={styles.centered}>
        {isNow ? `Nothing done ${howLongAgo(period, today).toLowerCase()} yet` : `Nothing done in this ${period.kind}`}
      </Words>
      <Words size={17} color={colors.quietText} style={styles.centered}>
        {isNow
          ? 'Once you do a set, your time, categories and totals appear here. Until then, you can look back.'
          : 'Rest days are part of it too. Look at another time to see your totals.'}
      </Words>
    </View>
  );
}

/** A year can have many, so more than this only when asked for. */
const LATEST = 5;

function EndedEarly({ sessions, today }: { sessions: Session[]; today: Day }) {
  const colors = useColors();
  const [isWhole, setWhole] = useState(false);
  const ended = sessions.filter(({ endedEarly }) => endedEarly !== null).reverse();
  if (ended.length === 0) return null;
  return (
    <Section title="Ended early">
      {(isWhole ? ended : ended.slice(0, LATEST)).map(({ day, endedEarly, items }) => {
        const name = periodInWords({ kind: 'day', first: day, last: day }, today);
        const reason = endedEarly!.reason ?? 'No reason given';
        const done = `${items.filter(isFinished).length} of ${countExercises(items)} finished`;
        return (
          <View key={day} accessible accessibilityLabel={`${name}. ${reason}. ${done}`} style={styles.ended}>
            <Words size={18} weight="bold">
              {name}
            </Words>
            <Words size={17}>{reason}</Words>
            <Words size={15} color={colors.quietText}>
              {done}
            </Words>
          </View>
        );
      })}
      {!isWhole && ended.length > LATEST && (
        <View style={styles.more}>
          <Button label={`Show all ${ended.length}`} onPress={() => setWhole(true)} />
        </View>
      )}
    </Section>
  );
}

function JustStarted() {
  const colors = useColors();
  return (
    <Words size={16} color={colors.quietText} style={[styles.centered, styles.started]}>
      This is just the start. With every workout, there is more to see here, and more to look back on.
    </Words>
  );
}

const styles = StyleSheet.create({
  part: { marginBottom: 28 },
  numbers: { flexDirection: 'row', gap: 12, paddingHorizontal: 4 },
  figure: { flex: 1 },
  value: { letterSpacing: -1 },
  note: { marginTop: 6, marginLeft: 4, lineHeight: 21 },
  chart: { marginTop: 10 },
  nothing: { gap: 8, paddingTop: 20, paddingBottom: 40, paddingHorizontal: 12 },
  centered: { textAlign: 'center', lineHeight: 26 },
  ended: { marginTop: 14, marginLeft: 4, gap: 2 },
  more: { marginTop: 18 },
  started: { marginBottom: 12, lineHeight: 23 },
});
