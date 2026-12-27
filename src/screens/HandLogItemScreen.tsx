import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { TRACKING_TYPES, trackingLabels, type TrackingType } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { AmountFields, Choice, Choices, FormScreen, Label, Missing } from '../look/Form';
import { categoryTints } from '../look/theme';
import { Words } from '../look/Words';
import { usePlan } from '../plan/usePlan';
import { notPlanned } from '../session/handLog';
import type { SessionExercise } from '../session/session';
import { useSettings } from '../settings/useSettings';
import { missingAmounts } from './ExerciseItemScreen';

/** What is typed for one Set, in every way it could be measured. */
type SetTexts = Record<TrackingType, string[]>;

/** Enters what was done of one Exercise, and hands it back to the Session being logged. */
export function HandLogItemScreen({ route, navigation }: NativeStackScreenProps<Screens, 'HandLogItem'>) {
  const { params } = route;
  const { day } = params;
  const { settings } = useSettings();
  const { workout } = usePlan(day);
  const { find } = useExercises();
  const { amountFrom, textsFor } = useAmounts();
  const original = 'item' in params ? params.item : undefined;
  const id = 'item' in params ? params.item.id : params.id;
  const [exercise] = useState(() => find('item' in params ? params.item.exerciseId : params.exerciseId));
  // The Session's own copy, once there is one
  const { name, category } = original ?? exercise;
  // What was planned is kept as the Target, however much of it was done
  const target = workout?.items.some((item) => item.id === id) ? original?.target : undefined;

  const [type, setType] = useState(original?.target.type ?? exercise.trackingTypes[0]);
  const [sets, setSets] = useState<SetTexts[]>(() =>
    (original?.result.sets ?? [{}]).map((set) => ({
      reps: textsFor('reps', set.reps ?? null),
      time: textsFor('time', set.time ?? null),
      distance: textsFor('distance', set.distance ?? null),
    })),
  );
  const [weight, setWeight] = useState(() => textsFor('weight', original?.result.weight ?? null));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);

  const types = target
    ? [target.type]
    : TRACKING_TYPES.filter((each) => exercise.trackingTypes.includes(each) || each === type);
  // A run has both a distance and a time, whichever of them it is about
  const others = (['distance', 'time'] as const).filter(
    (each) =>
      each !== type &&
      type !== 'reps' &&
      (exercise.trackingTypes.includes(each) || original?.result.sets.some((set) => set[each])),
  );
  const measures = [type, ...others];

  const entered = sets
    .map((texts, index): SessionExercise['result']['sets'][number] =>
      Object.fromEntries(
        measures.flatMap((measure) => {
          const amount = amountFrom(measure, texts[measure], original?.result.sets[index]?.[measure]);
          return amount === null ? [] : [[measure, amount]];
        }),
      ),
    )
    .filter((set) => Object.keys(set).length > 0);
  const isMissing = entered.length === 0 || entered.some((set) => set[type] === undefined);

  function saveItem() {
    if (isMissing) {
      setHasTriedToSave(true);
      return;
    }
    const result = { sets: entered, weight: amountFrom('weight', weight, original?.result.weight) };
    const item =
      original && target
        ? { ...original, result }
        : notPlanned(
            { id, exerciseId: exercise.id, name, category, restBetweenSets: settings.defaultRest, ...original, result },
            type,
          );
    navigation.popTo('HandLog', { day, changed: { id, item } });
  }

  const change = (index: number, measure: TrackingType, changed: string[]) =>
    setSets(sets.map((texts, other) => (other === index ? { ...texts, [measure]: changed } : texts)));

  return (
    <FormScreen
      title={name}
      subtitle="What you did"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && <Missing items={isMissing ? [missingAmounts[type]] : []} />}
          <Button label="Save" kind="main" onPress={saveItem} />
        </>
      }
    >
      {types.length > 1 && (
        <>
          <Label>Measure it by</Label>
          <Choices>
            {types.map((each) => (
              <Choice
                key={each}
                role="radio"
                label={trackingLabels[each]}
                tint={categoryTints[category]}
                isChosen={each === type}
                onPress={() => setType(each)}
              />
            ))}
          </Choices>
        </>
      )}
      {sets.map((texts, index) =>
        measures.map((measure) => (
          <AmountFields
            key={`${index} ${measure}`}
            measure={measure}
            prefix={sets.length > 1 ? `Set ${index + 1}` : undefined}
            texts={texts[measure]}
            onChange={(changed) => change(index, measure, changed)}
            isOptional={measure !== type}
          />
        )),
      )}
      {sets.length > 1 && (
        <Words size={15} style={styles.note}>
          Leave a set empty if you didn't do it.
        </Words>
      )}
      <View style={styles.button}>
        <Button label="Add a set" onPress={() => setSets([...sets, sets[sets.length - 1]])} />
      </View>
      <AmountFields measure="weight" texts={weight} onChange={setWeight} isOptional />
      {original && (
        <View style={styles.remove}>
          <Button
            label="Remove from session"
            onPress={() => navigation.popTo('HandLog', { day, changed: { id, item: null } })}
          />
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 14, marginLeft: 4 },
  button: { marginTop: 18 },
  remove: { marginTop: 32 },
});
