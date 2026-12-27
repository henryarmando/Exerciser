import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { Button } from '../look/Button';
import { Choice, Choices, Field, FormScreen, Label, Missing } from '../look/Form';
import { tints } from '../look/theme';
import { WEEKDAYS, weekdayOf } from '../plan/day';
import { entryFor, timeFrom, type TimeEntry } from '../plan/timeOfDay';
import { usePlan } from '../plan/usePlan';

const HALVES = ['am', 'pm'] as const;
import { DayOver } from './DayOver';

/** Gives a day's Workout a set time, or leaves it as Any Time. */
export function WorkoutTimeScreen({ route, navigation }: NativeStackScreenProps<Screens, 'WorkoutTime'>) {
  const { workout, isOver, hasRepeating, setTime } = usePlan(route.params.day);
  const [isSet, setIsSet] = useState(Boolean(workout?.time));
  const [entry, setEntry] = useState<TimeEntry>(
    workout?.time ? entryFor(workout.time) : { hour: '', minute: '', half: 'am' },
  );
  const [days, setDays] = useState<'this' | 'weekday' | 'all'>('this');
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const time = timeFrom(entry);

  function saveTime() {
    if (isSet && time === null) {
      setHasTriedToSave(true);
      return;
    }
    setTime(isSet ? time : null, days);
    navigation.goBack();
  }

  if (isOver) return <DayOver onClose={navigation.goBack} />;
  const dayLabels = {
    this: 'Just this day',
    weekday: `This and future ${WEEKDAYS[weekdayOf(route.params.day)]}s`,
    all: 'This and all future days',
  };
  const fields = [
    { name: 'Hour', part: 'hour' },
    { name: 'Minute', part: 'minute' },
  ] as const;
  return (
    <FormScreen
      title="Time"
      subtitle="When to do this workout"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && isSet && time === null && (
            <Missing items={['an hour from 1 to 12', 'minutes from 0 to 59']} />
          )}
          <Button label="Save" kind="main" onPress={saveTime} />
        </>
      }
    >
      <Label>When</Label>
      <Choices>
        <Choice role="radio" label="Any time" tint={tints.chest} isChosen={!isSet} onPress={() => setIsSet(false)} />
        <Choice role="radio" label="At a set time" tint={tints.chest} isChosen={isSet} onPress={() => setIsSet(true)} />
      </Choices>
      {isSet && (
        <>
          <View style={styles.fields}>
            {fields.map(({ name, part }) => (
              <View key={part} style={styles.field}>
                <Label>{name}</Label>
                <Field
                  accessibilityLabel={name}
                  value={entry[part]}
                  onChangeText={(text) => setEntry({ ...entry, [part]: text.replace(/\D/g, '') })}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                />
              </View>
            ))}
          </View>
          <View style={styles.halves}>
            <Choices>
              {HALVES.map((half) => (
                <Choice
                  key={half}
                  role="radio"
                  label={half}
                  tint={tints.chest}
                  isChosen={entry.half === half}
                  onPress={() => setEntry({ ...entry, half })}
                />
              ))}
            </Choices>
          </View>
        </>
      )}
      {hasRepeating && (
        <>
          <Label>On which days</Label>
          <Choices>
            {(['this', 'weekday', 'all'] as const).map((each) => (
              <Choice
                key={each}
                role="radio"
                label={dayLabels[each]}
                tint={tints.legs}
                isChosen={each === days}
                onPress={() => setDays(each)}
              />
            ))}
          </Choices>
        </>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  halves: { marginTop: 18 },
});
