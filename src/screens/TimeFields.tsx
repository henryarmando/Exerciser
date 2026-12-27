import { StyleSheet, View } from 'react-native';

import { Choice, Choices, Field, Label } from '../look/Form';
import { tints } from '../look/theme';
import type { TimeEntry } from '../plan/timeOfDay';

export const WHAT_A_TIME_NEEDS = ['an hour from 1 to 12', 'minutes from 0 to 59'];

const HALVES = ['am', 'pm'] as const;
const FIELDS = [
  { name: 'Hour', part: 'hour' },
  { name: 'Minute', part: 'minute' },
] as const;

interface TimeFieldsProps {
  entry: TimeEntry;
  onChange(entry: TimeEntry): void;
}

/** Types a time of day. */
export function TimeFields({ entry, onChange }: TimeFieldsProps) {
  return (
    <>
      <View style={styles.fields}>
        {FIELDS.map(({ name, part }) => (
          <View key={part} style={styles.field}>
            <Label>{name}</Label>
            <Field
              accessibilityLabel={name}
              value={entry[part]}
              onChangeText={(text) => onChange({ ...entry, [part]: text.replace(/\D/g, '') })}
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
              onPress={() => onChange({ ...entry, half })}
            />
          ))}
        </Choices>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fields: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  halves: { marginTop: 18 },
});
