import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import { trackingLabels, type TrackingType } from '../exercises/exercise';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import type { Period } from '../periods/period';
import { howLongAgo } from '../periods/words';
import type { Day } from '../plan/day';
import { growthOf } from '../reports/growth';
import { PeriodColumns } from '../reports/PeriodColumns';
import { heaviestIn, sessionsIn, totalOf } from '../reports/totals';
import type { Session } from '../session/session';
import { GrowthInWords } from './GrowthInWords';

interface ChartProps {
  /** Every Session with the Exercise, and only what was done of it. */
  history: Session[];
  period: Period;
  today: Day;
}

/** One Tracking Type of an Exercise over a period: its total, its Growth and its chart. */
export function TotalChart({ history, period, today, type }: ChartProps & { type: TrackingType }) {
  const colors = useColors();
  const { totalInWords } = useAmounts();
  const when = howLongAgo(period, today).toLowerCase();
  const total = totalOf(sessionsIn(history, period), type);
  const inWords = (amount: number) => totalInWords({ type, amount });
  return (
    <Section title={trackingLabels[type]}>
      <View
        accessible
        accessibilityLabel={`${trackingLabels[type]}, ${when}: ${total === 0 ? 'nothing' : inWords(total)}`}
        style={styles.total}
      >
        <Words size={30} weight="bold" numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
          {total === 0 ? 'Nothing' : inWords(total)}
        </Words>
        <Words size={16} color={colors.quietText}>
          {when}
        </Words>
      </View>
      <GrowthInWords growth={growthOf(history, type, period, today)} type={type} period={period} today={today} />
      {total > 0 && (
        <View style={styles.chart}>
          <PeriodColumns
            title={trackingLabels[type]}
            period={period}
            today={today}
            valueIn={(part) => totalOf(sessionsIn(history, part), type)}
            inWords={inWords}
          />
        </View>
      )}
    </Section>
  );
}

/** The weights used over a period. They aren't added up, so it is the heaviest that counts. */
export function WeightChart({ history, period, today }: ChartProps) {
  const colors = useColors();
  const { weightInWords } = useAmounts();
  if (heaviestIn(sessionsIn(history, period)) === 0) return null;
  return (
    <Section title="Weight">
      <Words size={15} color={colors.quietText} style={styles.note}>
        The heaviest each {period.kind === 'year' ? 'month' : 'day'}
      </Words>
      <View style={styles.chart}>
        <PeriodColumns
          title="Heaviest weight"
          period={period}
          today={today}
          valueIn={(part) => heaviestIn(sessionsIn(history, part))}
          inWords={weightInWords}
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  total: { marginTop: 6, marginLeft: 4 },
  value: { letterSpacing: -1 },
  chart: { marginTop: 18 },
  note: { marginTop: 4, marginLeft: 4 },
});
