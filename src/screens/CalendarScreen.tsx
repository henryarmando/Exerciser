import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { MonthGrid } from '../calendar/MonthGrid';
import { Button } from '../look/Button';
import { Icon } from '../look/Icon';
import { TabScreen } from '../look/TabScreen';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';
import { dayOf, monthAfter, monthInWords, monthOf, type Month } from '../plan/day';

export function CalendarScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const colors = useColors();
  const today = dayOf(useToday());
  // Null follows today, so it moves on by itself when a month ends
  const [chosen, setChosen] = useState<Month | null>(null);
  const month = chosen ?? monthOf(today);
  const show = (other: Month) => setChosen(other === monthOf(today) ? null : other);

  return (
    <TabScreen
      title="Calendar"
      subtitle="Your days at a glance"
      action={
        month !== monthOf(today) && (
          <Button label="Today" spoken="Back to today" kind="header" onPress={() => setChosen(null)} />
        )
      }
    >
      <View style={styles.months}>
        <Turn icon="previous" label="Previous month" onPress={() => show(monthAfter(month, -1))} />
        <Words
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          size={22}
          weight="bold"
          style={styles.month}
        >
          {monthInWords(month)}
        </Words>
        <Turn icon="next" label="Next month" onPress={() => show(monthAfter(month, 1))} />
      </View>
      <MonthGrid month={month} today={today} onOpen={(day) => navigate('Day', { day })} />
      <Words size={15} color={colors.quietText} style={styles.hint}>
        Tap a day to see it or plan it.
      </Words>
    </TabScreen>
  );
}

function Turn({ icon, label, onPress }: { icon: 'previous' | 'next'; label: string; onPress(): void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.turn, { backgroundColor: colors.softGround, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  months: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  month: { flex: 1, textAlign: 'center', letterSpacing: -0.4 },
  turn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  hint: { marginTop: 14 },
});
