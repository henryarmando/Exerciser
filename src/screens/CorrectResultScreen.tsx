import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import type { TrackingType } from '../exercises/exercise';
import { Button } from '../look/Button';
import { AmountFields, FormScreen } from '../look/Form';
import { Words } from '../look/Words';
import { sessionIn, type SessionExercise } from '../session/session';
import { useSession } from '../session/SessionContext';
import { useNowInWords } from '../session/useNowInWords';

/** What there is to correct of each Set: what was planned first, then the other half of a run. */
function measuresOf({ target, gps, result }: SessionExercise): TrackingType[] {
  const others = (['distance', 'time'] as const).filter(
    (measure) => measure !== target.type && (gps || result.sets.some((set) => set[measure])),
  );
  return [target.type, ...others];
}

/** Corrects what was done of one Exercise. A Session in progress goes on meanwhile. */
export function CorrectResultScreen({ route, navigation }: NativeStackScreenProps<Screens, 'CorrectResult'>) {
  const { day, slot, itemId } = route.params;
  const { session, correct } = useSession();
  const { data } = useSavedData();
  const { amountFrom, textsFor } = useAmounts();
  const nowInWords = useNowInWords();
  const isCurrent = session?.day === day && session.slot === slot;
  // Kept as it was, so a Set that is done meanwhile doesn't change the form
  const [exercise] = useState(() =>
    (isCurrent ? session : sessionIn(data.sessions, day, slot)!).items.find((item): item is SessionExercise => item.id === itemId)!,
  );
  const { name, target, result } = exercise;
  const measures = measuresOf(exercise);
  const [isUnderWay] = useState(
    () => isCurrent && session.part.kind !== 'countdown' && session.items[session.part.item].id === itemId,
  );

  // Sets that weren't done can be filled in too, unless the user is about to do them
  const [sets, setSets] = useState(() =>
    Array.from({ length: isUnderWay ? result.sets.length : Math.max(result.sets.length, target.sets) }, (_, index) =>
      measures.map((measure) => textsFor(measure, result.sets[index]?.[measure] ?? null)),
    ),
  );
  const [weight, setWeight] = useState(() => textsFor('weight', result.weight));

  const change = (index: number, place: number, changed: string[]) =>
    setSets(
      sets.map((texts, other) =>
        other === index ? texts.map((old, each) => (each === place ? changed : old)) : texts,
      ),
    );

  function save() {
    const entered = sets.flatMap((texts, index) => {
      const amounts = measures.flatMap((measure, place) => {
        const amount = amountFrom(measure, texts[place], result.sets[index]?.[measure]);
        return amount === null ? [] : [[measure, amount] as const];
      });
      return amounts.length === 0 ? [] : [Object.fromEntries(amounts)];
    });
    correct(day, slot, itemId, {
      sets: entered,
      replaces: result.sets.length,
      weight: amountFrom('weight', weight, result.weight),
    });
    navigation.goBack();
  }

  return (
    <FormScreen
      title={name}
      subtitle={isCurrent ? nowInWords : 'Correct what you did'}
      onCancel={navigation.goBack}
      footer={<Button label="Save" kind="main" onPress={save} />}
    >
      {sets.map((texts, index) =>
        measures.map((measure, place) => (
          <AmountFields
            key={`${index} ${measure}`}
            measure={measure}
            prefix={sets.length > 1 ? `Set ${index + 1}` : undefined}
            texts={texts[place]}
            onChange={(changed) => change(index, place, changed)}
          />
        )),
      )}
      <AmountFields measure="weight" texts={weight} onChange={setWeight} isOptional />
      <Words size={15} style={styles.note}>
        {sets.length > 1 ? "Leave a set empty if you didn't do it." : "Leave it empty if you didn't do it."}
      </Words>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ note: { marginTop: 14, marginLeft: 4 } });
