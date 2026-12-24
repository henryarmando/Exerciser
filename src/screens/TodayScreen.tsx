import { Pressable, StyleSheet, View } from 'react-native';

import { useSavedData } from '../data/SavedDataContext';
import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useToday } from '../phone/PhoneContext';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function TodayScreen() {
  const today = useToday();
  const { data } = useSavedData();
  return (
    <TabScreen
      title={WEEKDAYS[today.getDay()]}
      subtitle={`${today.getDate()} ${MONTHS[today.getMonth()]}`}
    >
      <EmptyState
        icon="today"
        tint={tints.chest}
        title="Nothing planned today"
        message="Enjoy the rest. When you plan a workout for today, it will be here, ready to start."
      />
      {!data.welcomeDismissed && <Welcome />}
    </TabScreen>
  );
}

function Welcome() {
  const colors = useColors();
  const { save } = useSavedData();
  return (
    <View style={[styles.welcome, { backgroundColor: colors.softGround }]}>
      <Words size={16} style={styles.welcomeText}>
        Welcome. Everything you plan and do stays on this phone.
      </Words>
      <Pressable
        accessibilityRole="button"
        onPress={() => save({ welcomeDismissed: true })}
        style={[styles.gotIt, { backgroundColor: colors.text }]}
      >
        <Words size={16} weight="bold" color={colors.ground}>
          Got it
        </Words>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  welcome: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 34, padding: 10, paddingLeft: 24 },
  welcomeText: { flex: 1, lineHeight: 21 },
  gotIt: { minHeight: 48, borderRadius: 24, paddingHorizontal: 20, justifyContent: 'center' },
});
