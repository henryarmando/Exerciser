import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { restLength } from '../amounts/amounts';
import type { Screens } from '../App';
import { Choice, Choices, Label } from '../look/Form';
import { Section } from '../look/Section';
import { SwitchRow, ValueRow } from '../look/SettingRows';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePhone, useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import type { Units } from '../settings/settings';
import { useSettings } from '../settings/useSettings';
import { ruleOn, withRuleFrom } from '../streak/streak';
import { LockedPhoneTestScreen } from './LockedPhoneTestScreen';

/** Each subject is its own section component. A new one only has to be added to the list here. */
export function SettingsScreen() {
  const { appVersion } = usePhone();
  const colors = useColors();
  const [isTesting, setIsTesting] = useState(false);

  if (isTesting) return <LockedPhoneTestScreen onClose={() => setIsTesting(false)} />;
  return (
    <TabScreen title="Settings" subtitle={`Version ${appVersion}`}>
      <UnitSettings />
      <WeekSettings />
      <RestSettings />
      <StreakSettings />
      {/* TEMPORARY (ticket #3) */}
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsTesting(true)}
        style={[styles.test, { backgroundColor: colors.softGround }]}
      >
        <Words size={16} weight="bold">
          Locked-phone test
        </Words>
      </Pressable>
    </TabScreen>
  );
}

function UnitSettings() {
  const { settings, change } = useSettings();
  const { units } = settings;
  const changeUnits = (changes: Partial<Units>) => change({ units: { ...units, ...changes } });
  return (
    <Section title="Units">
      <OneOf
        label="Distance"
        options={[
          { value: 'miles', name: 'Miles' },
          { value: 'kilometres', name: 'Kilometres' },
        ]}
        chosen={units.distance}
        onChoose={(distance) => changeUnits({ distance })}
      />
      <OneOf
        label="Weight"
        options={[
          { value: 'pounds', name: 'Pounds' },
          { value: 'kilograms', name: 'Kilograms' },
        ]}
        chosen={units.weight}
        onChoose={(weight) => changeUnits({ weight })}
      />
    </Section>
  );
}

function WeekSettings() {
  const { settings, change } = useSettings();
  return (
    <Section title="Calendar">
      <OneOf
        label="First day of the week"
        options={[
          { value: 1, name: 'Monday' },
          { value: 0, name: 'Sunday' },
          { value: 6, name: 'Saturday' },
        ]}
        chosen={settings.weekStart}
        onChoose={(weekStart) => change({ weekStart })}
      />
    </Section>
  );
}

function RestSettings() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const { settings, change } = useSettings();
  const colors = useColors();
  return (
    <Section title="Rests">
      <SwitchRow
        label="Add rests automatically"
        isOn={settings.automaticRests}
        onChange={(automaticRests) => change({ automaticRests })}
      />
      <Words size={15} color={colors.quietText} style={styles.note}>
        Puts a rest between exercises as you add them.
      </Words>
      <ValueRow
        label="Rest length"
        value={restLength(settings.defaultRest)}
        hint="Opens it to change"
        onPress={() => navigate('RestLength')}
      />
      <Words size={15} color={colors.quietText} style={styles.note}>
        For new rests, between exercises and between sets. Rests you've already planned stay as they are.
      </Words>
    </Section>
  );
}

function StreakSettings() {
  const { settings, change } = useSettings();
  const { clock } = usePhone();
  const colors = useColors();
  const { streakRules } = settings;
  return (
    <Section title="Streak">
      <OneOf
        label="Streak rule"
        options={[
          { value: 'every-other-day', name: 'Every other day' },
          { value: 'every-day', name: 'Every day' },
        ]}
        chosen={ruleOn(streakRules, dayOf(useToday()))}
        onChoose={(rule) => change({ streakRules: withRuleFrom(streakRules, dayOf(clock.now()), rule) })}
      />
      <Words size={15} color={colors.quietText} style={[styles.note, styles.underChoices]}>
        Every other day: one day off is fine, but two in a row end your streak.
      </Words>
      <Words size={15} color={colors.quietText} style={styles.note}>
        Every day: any day off ends your streak.
      </Words>
      <Words size={15} color={colors.quietText} style={styles.note}>
        A day counts once you finish an exercise. A new rule starts today, and you keep the streak you've earned.
      </Words>
    </Section>
  );
}

interface OneOfProps<Value> {
  label: string;
  options: { value: Value; name: string }[];
  chosen: Value;
  onChoose(value: Value): void;
}

/** A labelled choice that is saved as soon as it is made. */
function OneOf<Value extends string | number>({ label, options, chosen, onChoose }: OneOfProps<Value>) {
  return (
    <>
      <Label>{label}</Label>
      <Choices>
        {options.map(({ value, name }) => (
          <Choice
            key={value}
            role="radio"
            label={name}
            tint={tints.chest}
            isChosen={value === chosen}
            onPress={() => onChoose(value)}
          />
        ))}
      </Choices>
    </>
  );
}

const styles = StyleSheet.create({
  note: { marginLeft: 4, marginBottom: 8, lineHeight: 21 },
  underChoices: { marginTop: 12 },
  test: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
