import { StyleSheet, View } from 'react-native';

import { DayPicker } from '../calendar/DayPicker';
import { Choice, Choices, Label } from '../look/Form';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dayInWords, type Day } from '../plan/day';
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
      <Label>Repeat</Label>
      <Choices>
        {[null, ...EVERY].map((each) => (
          <Choice
            key={each}
            role="radio"
            label={each ? everyLabels[each] : "Doesn't repeat"}
            tint={tints.cardio}
            isChosen={each === every}
            onPress={() => onChange({ ...entry, every: each })}
          />
        ))}
      </Choices>
      {every && (
        <>
          {(every === 'week' || every === 'month') && (
            <Note>{repeatInWords(now?.every === every ? now : { every, anchor: day })}</Note>
          )}
          <Label>Ends</Label>
          <Choices>
            <Choice
              role="radio"
              label="Never"
              tint={tints.cardio}
              isChosen={!hasEnd}
              onPress={() => onChange({ ...entry, hasEnd: false })}
            />
            <Choice
              role="radio"
              label="On a day"
              tint={tints.cardio}
              isChosen={hasEnd}
              onPress={() => onChange({ ...entry, hasEnd: true })}
            />
          </Choices>
          {hasEnd && (
            <View style={styles.end}>
              <Note>{until ? `Last day: ${dayInWords(until)} ${until.slice(0, 4)}` : 'Choose the last day'}</Note>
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
        {`${repeatInWords(repeat)}${until ? `. Last day: ${dayInWords(until)} ${until.slice(0, 4)}` : ''}`}
      </Note>
      <Note>To change or stop it, choose “This and future days”.</Note>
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
