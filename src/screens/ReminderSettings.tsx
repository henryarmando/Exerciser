import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { Section } from '../look/Section';
import { SwitchRow, ValueRow } from '../look/SettingRows';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePhone } from '../phone/PhoneContext';
import { timeInWords } from '../plan/timeOfDay';
import type { ReminderSettings as Reminders } from '../settings/settings';
import { useSettings } from '../settings/useSettings';

export function ReminderSettings() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const { settings, change } = useSettings();
  const { notifications, clock } = usePhone();
  const colors = useColors();
  // Android doesn't say when the user changes this, so look again and again, as when they come back
  const isAllowed = useSyncExternalStore(clock.onTick, notifications.isAllowed);
  const { reminders } = settings;
  const { workout, evening, eveningTime } = reminders;

  function turn(changes: Partial<Reminders>) {
    change({ reminders: { ...reminders, ...changes } });
    if (changes.workout || changes.evening) void notifications.requestAccess();
  }

  return (
    <Section title="Reminders">
      {(workout || evening) && !isAllowed && (
        <View style={[styles.blocked, { backgroundColor: colors.softGround }]}>
          <Words size={17} weight="bold">
            Your phone is holding reminders back
          </Words>
          <Words size={16} style={styles.blockedText}>
            Exerciser isn't allowed to show notifications yet. Press the button and allow them. If your phone opens
            its settings instead, turn on notifications there, and also “Reminders” if it's listed.
          </Words>
          <Pressable
            accessibilityRole="button"
            onPress={() => void notifications.turnOn()}
            style={({ pressed }) => [styles.turnOn, { backgroundColor: colors.text, opacity: pressed ? 0.7 : 1 }]}
          >
            <Words size={17} weight="bold" color={colors.ground} style={styles.turnOnText}>
              Turn on notifications
            </Words>
          </Pressable>
        </View>
      )}
      <SwitchRow label="At a workout's set time" isOn={workout} onChange={(isOn) => turn({ workout: isOn })} />
      <Words size={15} color={colors.quietText} style={styles.note}>
        Workouts planned for any time don't get one.
      </Words>
      <SwitchRow label="Evening nudge" isOn={evening} onChange={(isOn) => turn({ evening: isOn })} />
      <Words size={15} color={colors.quietText} style={styles.note}>
        Only on days when your streak would end.
      </Words>
      {evening && (
        <ValueRow
          label="Time of the nudge"
          value={timeInWords(eveningTime)}
          hint="Opens it to change"
          onPress={() => navigate('EveningTime')}
        />
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  note: { marginLeft: 4, marginBottom: 8, lineHeight: 21 },
  blocked: { marginTop: 12, marginBottom: 8, borderRadius: 34, padding: 20, gap: 8 },
  blockedText: { lineHeight: 23 },
  turnOn: { marginTop: 6, minHeight: 56, borderRadius: 28, paddingHorizontal: 20, justifyContent: 'center' },
  turnOnText: { textAlign: 'center' },
});
