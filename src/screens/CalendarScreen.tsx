import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { MonthGoals } from '../goals/MonthGoals';
import { goalsReachedDuring } from '../goals/reachedDays';
import { useGoals } from '../goals/useGoals';
import { MonthGrid } from '../calendar/MonthGrid';
import { Button } from '../look/Button';
import { TabScreen } from '../look/TabScreen';
import { Turn } from '../look/Turn';
import { Words } from '../look/Words';
import { periodOf } from '../periods/period';
import { useToday } from '../phone/PhoneContext';
import { dayOf, monthAfter, monthInWords, monthOf, type Month } from '../plan/day';
import { useHistory } from '../reports/useHistory';
import { useSettings } from '../settings/useSettings';

export function CalendarScreen() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const today = dayOf(useToday());
  // Null follows today, so it moves on by itself when a month ends
  const [chosen, setChosen] = useState<Month | null>(null);
  const month = chosen ?? monthOf(today);
  const { goals } = useGoals();
  const { weekStart } = useSettings().settings;
  const history = useHistory(today);
  const days = useMemo(() => periodOf('month', `${month}-01`, weekStart), [month, weekStart]);
  const reached = useMemo(
    () => new Set(goalsReachedDuring(days, goals, history, weekStart).keys()),
    [days, goals, history, weekStart],
  );
  const show = (other: Month) => setChosen(other === monthOf(today) ? null : other);

  return (
    <TabScreen
      title="Calendar"
      subtitle="Tap a day to see it or plan it"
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
      <MonthGrid month={month} today={today} reached={reached} onOpen={(day) => navigate('Day', { day })} />
      <MonthGoals month={days} sessions={history} today={today} />
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  months: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  month: { flex: 1, textAlign: 'center', letterSpacing: -0.4 },
});
