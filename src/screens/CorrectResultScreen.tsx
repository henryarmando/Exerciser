import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { useSavedData } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { AmountFields, FormScreen } from '../look/Form';
import { Words } from '../look/Words';
import type { SessionExercise } from '../session/session';
import { useSession } from '../session/SessionContext';
import { useNowInWords } from '../session/useNowInWords';

/** Corrects what was done of one Exercise. A Session in progress goes on meanwhile. */
export function CorrectResultScreen({ route, navigation }: NativeStackScreenProps<Screens, 'CorrectResult'>) {
  const { day, itemId } = route.params;
  const { session, correct } = useSession();
  const { data } = useSavedData();
  const { amountFrom, textsFor } = useAmounts();
  const nowInWords = useNowInWords();
  const isCurrent = session?.day === day;
  // Kept as it was, so a Set that is done meanwhile doesn't change the form
  const [{ name, target, result }] = useState(() =>
    (isCurrent ? session : data.sessions[day]).items.find((item): item is SessionExercise => item.id === itemId)!,
  );
  const [isUnderWay] = useState(
    () => isCurrent && session.part.kind !== 'countdown' && session.items[session.part.item].id === itemId,
  );

  // Sets that weren't done can be filled in too, unless the user is about to do them
  const [sets, setSets] = useState(() =>
    Array.from({ length: isUnderWay ? result.sets.length : Math.max(result.sets.length, target.sets) }, (_, index) =>
      textsFor(target.type, result.sets[index]?.[target.type] ?? null),
    ),
  );
  const [weight, setWeight] = useState(() => textsFor('weight', result.weight));

  function save() {
    const entered = sets.flatMap((texts, index) => {
      const amount = amountFrom(target.type, texts, result.sets[index]?.[target.type]);
      return amount === null ? [] : [{ ...result.sets[index], [target.type]: amount }];
    });
    correct(day, itemId, {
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
      {sets.map((texts, index) => (
        <AmountFields
          key={index}
          measure={target.type}
          prefix={sets.length > 1 ? `Set ${index + 1}` : undefined}
          texts={texts}
          onChange={(changed) => setSets(sets.map((old, other) => (other === index ? changed : old)))}
        />
      ))}
      <AmountFields measure="weight" texts={weight} onChange={setWeight} isOptional />
      <Words size={15} style={styles.note}>
        {sets.length > 1 ? "Leave a set empty if you didn't do it." : "Leave it empty if you didn't do it."}
      </Words>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ note: { marginTop: 14, marginLeft: 4 } });
