import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dayStates, freeSlotOn, slotsOn, workoutStateOf } from '../calendar/dayState';
import { useSavedData } from '../data/SavedDataContext';
import { Segments } from '../look/Segments';
import { useToday } from '../phone/PhoneContext';
import { dayOf, type Day } from '../plan/day';
import { planIn, workoutOn } from '../plan/plan';
import { timeInWords } from '../plan/timeOfDay';

/**
 * The Workouts of a day, and which of them is on show. Most days have one, and then there is nothing
 * to choose from. Until the user chooses, it is the one to do next.
 */
export function useDayWorkouts(day: Day) {
  const { data } = useSavedData();
  const today = dayOf(useToday());
  const [choice, setChoice] = useState<{ day: Day; slot: number; isNew: boolean } | null>(null);

  const workouts = slotsOn(data, day)
    .map((slot) => ({
      slot,
      state: workoutStateOf(data, day, slot, today),
      time: workoutOn(planIn(data, slot), day)?.time ?? null,
    }))
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')); // Those at Any Time first
  const named = workouts.map(({ slot, state, time }, index) => {
    const isOnlyOne = workouts.filter((each) => each.time === time).length === 1;
    const name = time && isOnlyOne ? timeInWords(time) : `Workout ${index + 1}`;
    const isDone = state === 'completed' || state === 'endedEarly';
    return { value: slot, name: isDone ? `✓ ${name}` : name, spoken: `${name}, ${dayStates[state].toLowerCase()}` };
  });

  const has = (slot: number) => workouts.some((each) => each.slot === slot);
  const next =
    workouts.find(({ state }) => state === 'inProgress') ??
    workouts.find(({ state }) => state === 'planned') ??
    (day < today ? workouts[0] : workouts.at(-1));
  const chosen = choice?.day === day && (choice.isNew || has(choice.slot)) ? choice.slot : null;
  const slot = chosen ?? next?.slot ?? 0;
  if (!has(slot) && workouts.length > 0) named.push({ value: slot, name: 'New', spoken: 'New workout' });

  return {
    /** The one on show. */
    slot,
    state: workoutStateOf(data, day, slot, today),
    hasSeveral: named.length > 1,
    /** Whether every one was done or started. */
    areAllDone: workouts.every(({ state }) => state !== 'planned' && state !== 'missed' && state !== 'inProgress'),
    /** The next slot for a Workout that isn't there yet. */
    freeSlot: freeSlotOn(data, day),
    /** Shows a new one, for the user to fill. */
    addAnother: () => setChoice({ day, slot: freeSlotOn(data, day), isNew: true }),
    /** Null for a day with only one. */
    choices: named.length > 1 && (
      <View style={styles.choices}>
        <Segments options={named} chosen={slot} onChoose={(value) => setChoice({ day, slot: value, isNew: false })} />
      </View>
    ),
  };
}

const styles = StyleSheet.create({ choices: { marginBottom: 18 } });
