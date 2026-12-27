import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../look/Button';
import { Words } from '../look/Words';
import type { Day } from '../plan/day';
import { usePlan } from '../plan/usePlan';
import type { WorkoutItem } from '../plan/workout';

/**
 * After repeating items were moved, asks whether future days should follow. Until that is
 * answered, and when the screen is left without an answer, the change is for just this day.
 */
export function useFutureDaysQuestion(day: Day, slot: number) {
  const { workout, differsFromFuture, arrangeFutureDays } = usePlan(day, slot);
  const [since, setSince] = useState<{ day: Day; slot: number; items: WorkoutItem[] } | null>(null);
  useFocusEffect(useCallback(() => () => setSince(null), []));

  const isAsking = since?.day === day && since.slot === slot && differsFromFuture(since.items);
  return {
    /** To be called just before each such change. */
    onArrange: () => setSince((old) => (old?.day === day && old.slot === slot ? old : { day, slot, items: workout?.items ?? [] })),
    question: isAsking && (
      <Question
        onKeep={() => setSince(null)}
        onSpread={() => {
          arrangeFutureDays(since.items);
          setSince(null);
        }}
      />
    ),
  };
}

function Question({ onKeep, onSpread }: { onKeep(): void; onSpread(): void }) {
  return (
    <View style={styles.question}>
      <Words accessibilityLiveRegion="polite" size={16} weight="semiBold" style={styles.words}>
        Which days is this change for?
      </Words>
      <View style={styles.answers}>
        <View style={styles.answer}>
          <Button label="Just this day" onPress={onKeep} />
        </View>
        <View style={styles.answer}>
          <Button label="Future days too" onPress={onSpread} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { gap: 10 },
  words: { textAlign: 'center' },
  answers: { flexDirection: 'row', gap: 10 },
  answer: { flexGrow: 1, flexShrink: 1 },
});
