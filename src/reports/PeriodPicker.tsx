import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '../look/theme';
import { Turn } from '../look/Turn';
import { Words } from '../look/Words';
import { PERIOD_KINDS, type PeriodKind } from '../periods/period';
import { howLongAgo, periodInWords } from '../periods/words';
import type { Day } from '../plan/day';
import { capitalised } from '../text';
import type { usePeriod } from './usePeriod';

interface PeriodPickerProps {
  shown: ReturnType<typeof usePeriod>;
  today: Day;
  /** Where looking back stops, because there is nothing before it. */
  oldest: Day;
  /** All of them, unless some make no sense on this screen. */
  kinds?: readonly PeriodKind[];
}

/** Chooses between day, week, month and year, and goes back and forth in time. */
export function PeriodPicker({ shown, today, oldest, kinds = PERIOD_KINDS }: PeriodPickerProps) {
  const colors = useColors();
  const { period, isNow, changeKind, goBack, goForward } = shown;
  return (
    <>
      <View accessibilityRole="radiogroup" style={[styles.kinds, { backgroundColor: colors.softGround }]}>
        {kinds.map((kind) => {
          const isChosen = kind === period.kind;
          return (
            <Pressable
              key={kind}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
              onPress={() => changeKind(kind)}
              style={[styles.kind, isChosen && { backgroundColor: colors.text }]}
            >
              <Words
                size={16}
                weight={isChosen ? 'bold' : 'medium'}
                color={isChosen ? colors.ground : colors.text}
                maxFontSizeMultiplier={1.2}
              >
                {capitalised(kind)}
              </Words>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.time}>
        <Turn icon="previous" label={`Previous ${period.kind}`} isOff={period.first <= oldest} onPress={goBack} />
        <View
          accessible
          accessibilityRole="header"
          accessibilityLabel={`${howLongAgo(period, today)}, ${periodInWords(period, today)}`}
          accessibilityLiveRegion="polite"
          style={styles.names}
        >
          <Words size={20} weight="bold" style={styles.name}>
            {howLongAgo(period, today)}
          </Words>
          <Words size={16} color={colors.quietText} style={styles.name}>
            {periodInWords(period, today)}
          </Words>
        </View>
        <Turn icon="next" label={`Next ${period.kind}`} isOff={isNow} onPress={goForward} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  kinds: { flexDirection: 'row', borderRadius: 28, padding: 4 },
  kind: { flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  time: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginBottom: 22 },
  names: { flex: 1 },
  name: { textAlign: 'center' },
});
