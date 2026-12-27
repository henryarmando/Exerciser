import { StyleSheet, View } from 'react-native';

import { DayPicker } from '../calendar/DayPicker';
import { Label, OneOf } from '../look/Form';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dayAndYearInWords, type Day } from '../plan/day';
import { EVERY, everyLabels, repeatInWords, type Every, type Repeat } from '../plan/repeat';

export interface RepeatEntry {
  /** Null means it doesn't Repeat. */
  every: Every | null;
  hasEnd: boolean;
  /** Null until it is chosen. */
  until: Day | null;
}

interface RepeatFieldsProps {
  /** The first day the Repeat is for. */
  day: Day;
  entry: RepeatEntry;
  /** What it is before any change. */
  now?: Repeat;
  onChange(entry: RepeatEntry): void;
}

/** Whether, how often and until when an item Repeats. */
export function RepeatFields({ day, entry, now, onChange }: RepeatFieldsProps) {
  const { every, hasEnd, until } = entry;
  return (
    <>
      <OneOf
        label="Repeat"
        tint={tints.cardio}
        options={[null, ...EVERY].map((value) => ({ value, name: value ? everyLabels[value] : "Doesn't repeat" }))}
        chosen={every}
        onChoose={(chosen) => onChange({ ...entry, every: chosen })}
      />
      {every && (
        <>
          {(every === 'week' || every === 'month') && (
            <Note>{repeatInWords(now?.every === every ? now : { every, anchor: day })}</Note>
          )}
          <OneOf
            label="Ends"
            tint={tints.cardio}
            options={[
              { value: false, name: 'Never' },
              { value: true, name: 'On a day' },
            ]}
            chosen={hasEnd}
            onChoose={(chosen) => onChange({ ...entry, hasEnd: chosen })}
          />
          {hasEnd && (
            <View style={styles.end}>
              <Note>{until ? `Last day: ${dayAndYearInWords(until)}` : 'Choose the last day'}</Note>
              <DayPicker chosen={until} first={day} onChoose={(last) => onChange({ ...entry, until: last })} />
            </View>
          )}
        </>
      )}
    </>
  );
}

/** How an item Repeats, while only one day of it is being changed. */
export function RepeatNow({ repeat }: { repeat: Repeat & { until: Day | null } }) {
  const { until } = repeat;
  return (
    <>
      <Label>Repeat</Label>
      <Note>
        {`${repeatInWords(repeat)}${until ? `. Last day: ${dayAndYearInWords(until)}` : ''}`}
      </Note>
      <Note>To change or stop it, choose "This and future days".</Note>
    </>
  );
}

function Note({ children }: { children: string }) {
  const colors = useColors();
  return (
    <Words size={16} color={colors.quietText} style={styles.note}>
      {children}
    </Words>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 8, marginLeft: 4, lineHeight: 22 },
  end: { gap: 8 },
});
