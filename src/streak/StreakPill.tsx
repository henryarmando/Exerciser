import { StyleSheet, View } from 'react-native';

import { ink } from '../look/theme';
import { Words } from '../look/Words';
import { streakInWords } from './streak';

/** The dark pill in Today's header. Without a Streak it is an invitation, never a zero. */
export function StreakPill({ streak }: { streak: number }) {
  return (
    <View
      accessible
      accessibilityLabel={
        streak === 0
          ? 'Ready for a new streak. Finish an exercise today to start one.'
          : `Streak: ${streakInWords(streak)}`
      }
      style={styles.pill}
    >
      {streak > 0 && (
        // Large already, so it hardly grows, to leave the day of the week its room
        <Words size={26} weight="bold" color="#ffffff" maxFontSizeMultiplier={1.1}>
          {streak}
        </Words>
      )}
      <Words size={14} color="#ffffff" maxFontSizeMultiplier={1.3}>
        {streak === 0 ? 'Ready for a\nnew streak' : 'day\nstreak'}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ink,
  },
});
