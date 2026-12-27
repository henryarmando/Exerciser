import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../look/Button';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodInWords } from '../periods/words';
import type { Day } from '../plan/day';
import type { Session, SessionExercise } from '../session/session';
import { useResultInWords } from '../session/useResultInWords';

/** A year can have hundreds, so more than this only when asked for. */
const FIRST = 10;

/** Each time the Exercise was done, with its weight, the newest first. */
export function ExerciseHistory({ sessions, today }: { sessions: Session[]; today: Day }) {
  const colors = useColors();
  const resultInWords = useResultInWords();
  const [isWhole, setWhole] = useState(false);
  const times = [...sessions].reverse().flatMap(({ day, items }) =>
    items
      .filter((item): item is SessionExercise => item.kind === 'exercise' && item.result.sets.length > 0)
      .map((item) => ({ day, item })),
  );
  if (times.length === 0) return null;
  return (
    <Section title="History">
      {(isWhole ? times : times.slice(0, FIRST)).map(({ day, item }) => {
        const name = periodInWords({ kind: 'day', first: day, last: day }, today);
        return (
          <View
            key={`${day} ${item.id}`}
            accessible
            accessibilityLabel={`${name}, ${resultInWords(item)}`}
            style={styles.row}
          >
            <Words size={18} weight="bold">
              {resultInWords(item)}
            </Words>
            <Words size={16} color={colors.quietText}>
              {name}
            </Words>
          </View>
        );
      })}
      {!isWhole && times.length > FIRST && (
        <View style={styles.more}>
          <Button label={`Show all ${times.length}`} onPress={() => setWhole(true)} />
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { marginTop: 14, marginLeft: 4, gap: 2 },
  more: { marginTop: 18 },
});
