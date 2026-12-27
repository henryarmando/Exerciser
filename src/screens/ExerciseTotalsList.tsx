import { StyleSheet, View } from 'react-native';

import { totalSetsInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import { TRACKING_TYPES, type Exercise } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Section } from '../look/Section';
import { categoryTints, ink, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { totalsByExercise, type ExerciseTotals } from '../reports/totals';
import type { Session } from '../session/session';

/**
 * What was done of each Exercise, the most Sets first. They go by the names they have now, so that
 * one that was renamed is a single row, or the last names they had if they were deleted.
 */
export function ExerciseTotalsList({ sessions }: { sessions: Session[] }) {
  const { exercises, find } = useExercises();
  const rows = totalsByExercise(sessions)
    .map((totals) => ({ totals, exercise: find(totals.exerciseId) }))
    .sort((a, b) => b.totals.sets - a.totals.sets || a.exercise.name.localeCompare(b.exercise.name));
  return (
    <Section title="Exercises">
      {rows.map(({ totals, exercise }) => (
        <ExerciseTotalsRow
          key={exercise.id}
          exercise={exercise}
          totals={totals}
          isDeleted={!exercises.includes(exercise)}
        />
      ))}
    </Section>
  );
}

interface RowProps {
  exercise: Exercise;
  totals: ExerciseTotals;
  isDeleted: boolean;
}

/** Reps, time and distance each have their own total, because nothing turns one into another. */
function ExerciseTotalsRow({ exercise, totals: { sets, totals }, isDeleted }: RowProps) {
  const colors = useColors();
  const { totalInWords } = useAmounts();
  const amounts = TRACKING_TYPES.flatMap((type) => {
    const amount = totals[type];
    return amount === undefined ? [] : [totalInWords({ type, amount })];
  });
  const spoken = [exercise.name, ...amounts, totalSetsInWords(sets)];
  if (isDeleted) spoken.push('no longer in your library');
  return (
    <View accessible accessibilityLabel={spoken.join(', ')} style={styles.row}>
      <View style={styles.heading}>
        <Words size={20} weight="bold" style={styles.name}>
          {exercise.name}
        </Words>
        <Words size={16} color={colors.quietText}>
          {totalSetsInWords(sets)}
        </Words>
      </View>
      <View style={styles.amounts}>
        {amounts.map((amount) => (
          <View key={amount} style={[styles.amount, { backgroundColor: categoryTints[exercise.category] }]}>
            <Words size={17} weight="bold" color={ink}>
              {amount}
            </Words>
          </View>
        ))}
      </View>
      {isDeleted && (
        <Words size={15} color={colors.quietText}>
          No longer in your library
        </Words>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, marginTop: 18, marginHorizontal: 4, gap: 6 },
  heading: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  name: { flex: 1, letterSpacing: -0.4 },
  amounts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  amount: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6 },
});
