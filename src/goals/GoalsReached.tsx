import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useAmounts } from '../amounts/useAmounts';
import { useExercises } from '../exercises/useExercises';
import { coral, ink, tints } from '../look/theme';
import { Words } from '../look/Words';
import { howLongAgo } from '../periods/words';
import { useAppearance, useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { useReachedGoals } from './ReachedGoalsContext';

/**
 * Celebrates the Goals that were just reached, all in one go. It is on the screens where a Workout
 * ends or is corrected, and is gone once the user leaves the screen that showed it.
 */
export function GoalsReached() {
  const { reached, clear } = useReachedGoals();
  const isFocused = useIsFocused();
  const { find } = useExercises();
  const { totalInWords } = useAmounts();
  const today = dayOf(useToday());
  useFocusEffect(useCallback(() => clear, [clear]));
  if (reached.length === 0 || !isFocused) return null;

  const title = reached.length === 1 ? 'Goal reached' : `${reached.length} goals reached`;
  const goals = reached.map(({ goal, period }) => ({
    name: find(goal.exerciseId).name,
    amount: `${totalInWords(goal)} ${howLongAgo(period, today).toLowerCase()}`,
  }));
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={[title, ...goals.map(({ name, amount }) => `${name}, ${amount}`)].join('. ')}
      style={styles.card}
    >
      <Badge />
      <View style={styles.words}>
        <Words size={20} weight="bold" color={ink}>
          {title}
        </Words>
        {goals.map(({ name, amount }) => (
          <Words key={`${name} ${amount}`} size={16} color={ink}>
            {name}, {amount}
          </Words>
        ))}
      </View>
    </View>
  );
}

/** Springs up once. With reduced motion it is simply there. */
function Badge() {
  const { reducedMotion } = useAppearance();
  const size = useSharedValue(reducedMotion ? 1 : 0);
  useEffect(() => {
    if (reducedMotion) size.set(1);
    // The phone layer already decided, so Reanimated mustn't ask the phone itself.
    else size.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.back(2.5)), reduceMotion: ReduceMotion.Never }));
  }, [reducedMotion, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));
  return (
    <Animated.View testID="goal reached" style={[styles.badge, style]}>
      <Words size={26} weight="bold" color={ink} maxFontSizeMultiplier={1}>
        ✓
      </Words>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 20,
    marginBottom: 12,
    borderRadius: 34,
    padding: 16,
    backgroundColor: tints.abdomen,
  },
  badge: { width: 52, height: 52, borderRadius: 26, backgroundColor: coral, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, gap: 2 },
});
