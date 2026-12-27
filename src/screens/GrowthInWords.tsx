import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import { trackingLabels, type TrackingType } from '../exercises/exercise';
import { Icon } from '../look/Icon';
import { ink, tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { isIn, type Period } from '../periods/period';
import { periodInWords } from '../periods/words';
import type { Day } from '../plan/day';
import type { Growth } from '../reports/growth';

interface GrowthInWordsProps {
  growth: Growth;
  type: TrackingType;
  period: Period;
  today: Day;
}

/** Growth as a shape and in words. Less is said as plainly as more, and never as a failure. */
export function GrowthInWords({ growth, type, period, today }: GrowthInWordsProps) {
  const colors = useColors();
  const { totalInWords } = useAmounts();
  const { kind } = period;
  const isNow = isIn(period, today);
  const measured = trackingLabels[type].toLowerCase();
  const earlier = isNow ? `by the same point last ${kind}` : `the ${kind} before`;

  function words(): { headline: string; detail: string | null } {
    if (growth.kind === 'just-begun') {
      return {
        headline: `This ${kind} has just begun`,
        detail: `Once you do this exercise, you can see how the two ${kind}s compare.`,
      };
    }
    if (growth.kind === 'nothing-earlier') {
      return {
        headline: isNow ? 'Nothing to compare with yet' : 'Nothing to compare with',
        detail: `You hadn't tracked ${measured} for this exercise ${earlier}.`,
      };
    }

    const { change, now, before } = growth;
    if (now === 0 && before === 0) {
      return { headline: isNow ? `Nothing so far in either ${kind}` : `Nothing in either ${kind}`, detail: null };
    }
    const [comparison, than] = { more: ['More', 'than'], same: ['About the same', 'as'], less: ['Less', 'than'] }[change];
    const difference = totalInWords({ type, amount: Math.abs(now - before) });
    const sentences = [
      change === 'more' && before > 0 && `${difference} more.`,
      change === 'less' && `${difference} ${type === 'reps' ? 'fewer' : 'less'}.`,
      `It was ${before === 0 ? 'nothing' : totalInWords({ type, amount: before })} ${earlier}.`,
      change === 'less' && isNow && today < period.last && `There's still time this ${kind}.`,
      change === 'less' && !isNow && `A lighter ${kind} is part of it too.`,
    ];
    return {
      headline: isNow ? `${comparison} so far ${than} last ${kind}` : `${comparison} ${than} the ${kind} before`,
      detail: sentences.filter(Boolean).join(' '),
    };
  }

  const { headline, detail } = words();
  const days =
    growth.kind === 'compared' &&
    `Comparing ${stretchInWords(growth.days, today)} with ${stretchInWords(growth.daysBefore, today)}`;
  const change = growth.kind === 'compared' && (growth.now > 0 || growth.before > 0) ? growth.change : null;
  const spoken = [`Growth in ${measured}`, headline, detail?.replace(/\.$/, ''), days].filter(Boolean).join('. ');

  return (
    <View
      accessible
      accessibilityLabel={growth.kind === 'compared' ? spoken : `${spoken}.`}
      style={[styles.card, { backgroundColor: colors.softGround }]}
    >
      {change && (
        <View testID={`growth ${change}`} style={[styles.circle, { backgroundColor: changeTints[change] }]}>
          <Icon name={change} size={26} color={ink} />
        </View>
      )}
      <View style={styles.words}>
        <Words size={18} weight="bold">
          {headline}
        </Words>
        {detail && (
          <Words size={16} style={styles.detail}>
            {detail}
          </Words>
        )}
        {days && (
          <Words size={14} color={colors.quietText} style={styles.detail}>
            {days}
          </Words>
        )}
      </View>
    </View>
  );
}

/** Calm ones for all three, so that less doesn't look like a warning. */
const changeTints = { more: tints.cardio, same: tints.abdomen, less: tints.legs };

function stretchInWords({ first, last }: Pick<Period, 'first' | 'last'>, today: Day) {
  return periodInWords({ kind: first === last ? 'day' : 'week', first, last }, today);
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, borderRadius: 24, padding: 16, marginTop: 12 },
  circle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 4 },
  detail: { lineHeight: 22 },
});
