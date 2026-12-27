import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { totalMeasures } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { trackingLabels, type TrackingType } from '../exercises/exercise';
import { useExercises } from '../exercises/useExercises';
import { GOAL_PERIODS, goalsOf, isSameGoal, type GoalPeriod } from '../goals/goal';
import { goalNames } from '../goals/useGoalInWords';
import { useGoals } from '../goals/useGoals';
import { Button } from '../look/Button';
import { AmountFields, Choice, Choices, FormScreen, Label, Missing } from '../look/Form';
import { categoryTints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { periodOf } from '../periods/period';
import { useToday } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { useSettings } from '../settings/useSettings';
import { capitalised } from '../text';

const missingAmounts: Record<TrackingType, string> = { reps: 'the reps', time: 'a time', distance: 'a distance' };

/** Sets a Goal for an Exercise, or changes or deletes one. */
export function GoalFormScreen({ route, navigation }: NativeStackScreenProps<Screens, 'GoalForm'>) {
  const { exerciseId, goal: edited } = route.params;
  const colors = useColors();
  const { goals, set, remove } = useGoals();
  const { find } = useExercises();
  const { weekStart } = useSettings().settings;
  const { amountFrom, textsFor, totalInWords } = useAmounts();
  const today = dayOf(useToday());
  const exercise = find(exerciseId);

  /** The amount of the Goal there is now, if there is one. */
  const amountNow = (every: GoalPeriod, type: TrackingType) =>
    goalsOf(goals, periodOf(every, today, weekStart)).find((goal) => isSameGoal(goal, { exerciseId, every, type }))
      ?.amount ?? null;

  const [type, setType] = useState(edited?.type ?? exercise.trackingTypes[0]);
  const [every, setEvery] = useState<GoalPeriod>(
    () => edited?.every ?? GOAL_PERIODS.find((each) => amountNow(each, type) === null) ?? 'week',
  );
  // Kept as it was, so the form doesn't change while it closes after deleting
  const [original] = useState(() => edited && amountNow(edited.every, edited.type));
  const [texts, setTexts] = useState(() => textsFor(totalMeasures[type], original ?? null));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const amount = amountFrom(totalMeasures[type], texts, original);
  const existing = edited ? null : amountNow(every, type);

  function chooseType(chosen: TrackingType) {
    if (chosen === type) return;
    setType(chosen);
    setTexts(textsFor(totalMeasures[chosen], null));
  }

  function saveGoal() {
    if (amount === null) {
      setHasTriedToSave(true);
      return;
    }
    set({ exerciseId, every, type }, amount);
    navigation.goBack();
  }

  function deleteGoal() {
    navigation.goBack();
    remove({ exerciseId, every, type });
  }

  return (
    <FormScreen
      title={exercise.name}
      subtitle={edited ? `${goalNames[every]} goal` : 'Set a goal'}
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && <Missing items={amount === null ? [missingAmounts[type]] : []} />}
          <Button label="Save" kind="main" onPress={saveGoal} />
        </>
      }
    >
      {!edited && (
        <>
          <Label>For every</Label>
          <Choices>
            {GOAL_PERIODS.map((each) => (
              <Choice
                key={each}
                role="radio"
                label={capitalised(each)}
                tint={categoryTints[exercise.category]}
                isChosen={each === every}
                onPress={() => setEvery(each)}
              />
            ))}
          </Choices>
          {exercise.trackingTypes.length > 1 && (
            <>
              <Label>Measure it by</Label>
              <Choices>
                {exercise.trackingTypes.map((each) => (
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
        </>
      )}
      <AmountFields measure={totalMeasures[type]} texts={texts} onChange={setTexts} />
      {existing !== null && (
        <Words size={16} weight="semiBold" accessibilityLiveRegion="polite" style={styles.note}>
          You already have this one, at {totalInWords({ type, amount: existing })}. Saving changes it.
        </Words>
      )}
      <Words size={15} color={colors.quietText} style={styles.note}>
        {edited || existing !== null
          ? `A new amount counts for all of this ${every}. Past ${every}s stay as they are.`
          : `It starts again every ${every}. What you have already done this ${every} counts too.`}
      </Words>
      {edited && (
        <View style={styles.delete}>
          <Button label="Delete goal" onPress={deleteGoal} />
        </View>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 14, marginLeft: 4, lineHeight: 22 },
  delete: { marginTop: 32 },
});
