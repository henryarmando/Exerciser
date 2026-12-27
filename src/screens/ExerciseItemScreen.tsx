import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { TRACKING_TYPES, trackingLabels, type TrackingType } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { Button } from '../look/Button';
import { AmountFields, Choice, Choices, FormScreen, Label, Missing } from '../look/Form';
import { SwitchRow } from '../look/SettingRows';
import { categoryTints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePlan, type Days } from '../plan/usePlan';
import type { ExerciseItem } from '../plan/workout';
import { useSettings } from '../settings/useSettings';

export const missingAmounts: Record<TrackingType, string> = { reps: 'the reps', time: 'a time', distance: 'a distance' };
import { DayOver } from './DayOver';
import { RepeatFields, RepeatNow, type RepeatEntry } from './RepeatFields';
import { WhichDays } from './WhichDays';

const removeLabels: Record<Days, string> = {
  this: 'Remove from just this day',
  future: 'Remove from this and future days',
};

/** Sets the Target of an Exercise being added to a day, or changes or removes one already there. */
export function ExerciseItemScreen({ route, navigation }: NativeStackScreenProps<Screens, 'ExerciseItem'>) {
  const { params } = route;
  const { workout, isOver, repeatOf, addExercise, changeExercise, remove } = usePlan(params.day);
  const { find } = useExercises();
  const { settings } = useSettings();
  const { amountFrom, textsFor } = useAmounts();
  const colors = useColors();
  // Kept as it was, so the form doesn't change while it closes after removing
  const [original] = useState(() =>
    'itemId' in params
      ? workout?.items.find((item): item is ExerciseItem => item.kind === 'exercise' && item.id === params.itemId)
      : undefined,
  );
  const [exercise] = useState(() => find('itemId' in params ? original!.exerciseId : params.exerciseId));
  const target = original?.target;

  const [type, setType] = useState(target?.type ?? exercise.trackingTypes[0]);
  const [amount, setAmount] = useState(() => textsFor(type, target?.amount ?? null));
  const [sets, setSets] = useState(() => textsFor('sets', target?.sets ?? 1));
  const [weight, setWeight] = useState(() => textsFor('weight', target?.weight ?? null));
  // An item with one Set has had no use for this yet, so it follows the setting until it does
  const [rest, setRest] = useState(() =>
    textsFor('rest', original && original.target.sets > 1 ? original.restBetweenSets : settings.defaultRest),
  );
  const [repeating] = useState(() => original && repeatOf(original.id));
  const [days, setDays] = useState<Days>('this');
  const [repeat, setRepeat] = useState<RepeatEntry>({
    every: repeating?.every ?? null,
    hasEnd: Boolean(repeating?.until),
    until: repeating?.until ?? null,
  });
  const isForThisDay = repeating !== undefined && days === 'this';
  // Follows the Category until the user says otherwise. Reps have no use for it, so they say nothing.
  const [chosenGps, setChosenGps] = useState(original && original.target.type !== 'reps' ? original.gps : null);
  const gps = type !== 'reps' && (chosenGps ?? exercise.category === 'Cardio');
  const [hasTriedToSave, setHasTriedToSave] = useState(false);

  const entered = {
    amount: amountFrom(type, amount, target?.type === type ? target.amount : null),
    sets: amountFrom('sets', sets),
    weight: amountFrom('weight', weight, target?.weight),
  };
  const missing: string[] = [];
  if (entered.amount === null) missing.push(missingAmounts[type]);
  if (entered.sets === null) missing.push('the number of sets');
  const lacksEnd = !isForThisDay && repeat.every !== null && repeat.hasEnd && repeat.until === null;
  if (lacksEnd) missing.push('the last day');

  function chooseType(chosen: TrackingType) {
    if (chosen === type) return;
    setType(chosen);
    setAmount(textsFor(chosen, target?.type === chosen ? target.amount : null));
  }

  function saveItem() {
    if (entered.amount === null || entered.sets === null || lacksEnd) {
      setHasTriedToSave(true);
      return;
    }
    const planned = {
      exerciseId: exercise.id,
      target: { type, amount: entered.amount, sets: entered.sets, weight: entered.weight },
      restBetweenSets: amountFrom('rest', rest) ?? 0,
      gps,
    };
    const wanted = repeat.every && { every: repeat.every, until: repeat.hasEnd ? repeat.until : null };
    if (original) {
      changeExercise(original.id, planned, days, wanted);
      navigation.goBack();
    } else {
      addExercise(planned, wanted);
      navigation.pop(2); // Past the screen where it was chosen
    }
  }

  function removeItem(id: number) {
    navigation.goBack();
    remove(id, days);
  }

  if (isOver) return <DayOver onClose={navigation.goBack} />;
  // An item keeps its own Tracking Type, even once the Exercise no longer has it
  const types = TRACKING_TYPES.filter((each) => exercise.trackingTypes.includes(each) || each === target?.type);
  return (
    <FormScreen
      title={exercise.name}
      subtitle={original ? 'Change what to do' : 'Set what to do'}
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && <Missing items={missing} />}
          <Button label="Save" kind="main" onPress={saveItem} />
        </>
      }
    >
      {repeating && <WhichDays days={days} onChoose={setDays} />}
      {types.length > 1 && (
        <>
          <Label>Measure it by</Label>
          <Choices>
            {types.map((each) => (
              <Choice
                key={each}
                role="radio"
                label={trackingLabels[each]}
                tint={categoryTints[exercise.category]}
                isChosen={each === type}
                onPress={() => chooseType(each)}
              />
            ))}
          </Choices>
        </>
      )}
      <AmountFields measure={type} texts={amount} onChange={setAmount} />
      {type !== 'reps' && (
        <View style={styles.gps}>
          <SwitchRow label="Measure distance with GPS" isOn={gps} onChange={setChosenGps} />
          <Words size={15} color={colors.quietText} style={styles.gpsNote}>
            For outdoors, also with your phone locked. Turn it off for a treadmill or exercise bike.
          </Words>
        </View>
      )}
      <View style={styles.pair}>
        <View style={styles.half}>
          <AmountFields measure="sets" texts={sets} onChange={setSets} />
        </View>
        <View style={styles.half}>
          <AmountFields measure="weight" texts={weight} onChange={setWeight} isOptional />
        </View>
      </View>
      {(entered.sets ?? 1) > 1 && (
        <>
          <AmountFields measure="rest" texts={rest} onChange={setRest} />
          <Words size={15} style={styles.note}>
            Between each set and the next
          </Words>
        </>
      )}
      {isForThisDay ? (
        <RepeatNow repeat={repeating} />
      ) : (
        <RepeatFields day={params.day} entry={repeat} now={repeating} onChange={setRepeat} />
      )}
      {original && (
        <View style={styles.remove}>
          <Button label={repeating ? removeLabels[days] : 'Remove from workout'} onPress={() => removeItem(original.id)} />
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  half: { flex: 1 },
  gps: { marginTop: 14 },
  gpsNote: { marginLeft: 4, lineHeight: 21 },
  note: { marginTop: 8, marginLeft: 4 },
  remove: { marginTop: 32 },
});
