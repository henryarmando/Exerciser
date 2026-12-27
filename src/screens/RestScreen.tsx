import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { Button } from '../look/Button';
import { AmountFields, FormScreen, Missing } from '../look/Form';
import { usePlan, type Days } from '../plan/usePlan';
import type { RestItem } from '../plan/workout';
import { DayOver } from './DayOver';
import { WhichDays } from './WhichDays';

/** Changes or deletes a Rest in a day's Workout. */
export function RestScreen({ route, navigation }: NativeStackScreenProps<Screens, 'Rest'>) {
  const { day, slot, itemId } = route.params;
  const { workout, isOver, isRepeatingRest, changeRest, remove } = usePlan(day, slot);
  const { amountFrom, textsFor } = useAmounts();
  // Kept as it was, so the form doesn't change while it closes after deleting
  const [original] = useState(
    () => workout!.items.find((item): item is RestItem => item.kind === 'rest' && item.id === itemId)!,
  );
  const [isRepeating] = useState(() => isRepeatingRest(itemId));
  const [days, setDays] = useState<Days>('this');
  const [texts, setTexts] = useState(() => textsFor('rest', original.seconds));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const seconds = amountFrom('rest', texts);

  function saveRest() {
    if (seconds === null) {
      setHasTriedToSave(true);
      return;
    }
    changeRest(itemId, seconds, days);
    navigation.goBack();
  }

  function deleteRest() {
    navigation.goBack();
    remove(itemId, days);
  }

  if (isOver) return <DayOver onClose={navigation.goBack} />;
  return (
    <FormScreen
      title="Rest"
      subtitle="Between exercises"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && <Missing items={seconds === null ? ['how long to rest'] : []} />}
          <Button label="Save" kind="main" onPress={saveRest} />
        </>
      }
    >
      {isRepeating && <WhichDays days={days} onChoose={setDays} />}
      <AmountFields measure="rest" texts={texts} onChange={setTexts} />
      <View style={styles.delete}>
        <Button label="Delete rest" onPress={deleteRest} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ delete: { marginTop: 32 } });
