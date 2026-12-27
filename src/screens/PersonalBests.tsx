import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodInWords } from '../periods/words';
import type { Day } from '../plan/day';
import { personalBests, type Best } from '../reports/personalBests';
import type { Session } from '../session/session';

interface PersonalBestsProps {
  /** Every Session with the Exercise, and only what was done of it. */
  history: Session[];
  today: Day;
}

/** The best Sets of all time, whatever period the rest of the screen shows. */
export function PersonalBests({ history, today }: PersonalBestsProps) {
  const colors = useColors();
  const { distanceUnit, amountInWords, weightInWords } = useAmounts();
  const { reps, time, distance, pace, weight } = personalBests(history, distanceUnit.metres);
  return (
    <Section title="Personal bests">
      <Words size={15} color={colors.quietText} style={styles.note}>
        Of all time, and the day you first reached them
      </Words>
      <Row name="Most reps in one set" best={reps} inWords={(amount) => amountInWords({ type: 'reps', amount })} today={today} />
      <Row name="Longest distance" best={distance} inWords={(amount) => amountInWords({ type: 'distance', amount })} today={today} />
      <Row name="Longest time" best={time} inWords={(amount) => amountInWords({ type: 'time', amount })} today={today} />
      <Row name={`Fastest ${distanceUnit.name}`} best={pace} inWords={(amount) => amountInWords({ type: 'time', amount })} today={today} />
      <Row name="Heaviest weight" best={weight} inWords={weightInWords} today={today} />
      {pace && (
        <Words size={15} color={colors.quietText} style={styles.note}>
          {`The fastest ${distanceUnit.name} is the average over a whole set of at least 1 ${distanceUnit.name}, not the quickest ${distanceUnit.name} within it.`}
        </Words>
      )}
    </Section>
  );
}

interface RowProps {
  name: string;
  best: Best | undefined;
  inWords(amount: number): string;
  today: Day;
}

function Row({ name, best, inWords, today }: RowProps) {
  const colors = useColors();
  if (!best) return null;
  const day = periodInWords({ kind: 'day', first: best.day, last: best.day }, today);
  return (
    <View accessible accessibilityLabel={`${name}, ${inWords(best.amount)}, ${day}`} style={styles.row}>
      <Words size={16} color={colors.quietText}>
        {name}
      </Words>
      <Words size={24} weight="bold" style={styles.value}>
        {inWords(best.amount)}
      </Words>
      <Words size={16}>{day}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 6, marginLeft: 4, lineHeight: 21 },
  row: { marginTop: 16, marginLeft: 4, gap: 2 },
  value: { letterSpacing: -0.5 },
});
