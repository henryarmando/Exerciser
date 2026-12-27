import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import type { Screens } from '../App';
import { Button } from '../look/Button';
import { Choice, Choices, FormScreen, Label, Missing } from '../look/Form';
import { tints } from '../look/theme';
import { usePhone } from '../phone/PhoneContext';
import { WEEKDAYS, weekdayOf } from '../plan/day';
import { entryFor, timeFrom, type TimeEntry } from '../plan/timeOfDay';
import { usePlan } from '../plan/usePlan';
import { useSettings } from '../settings/useSettings';
import { DayOver } from './DayOver';
import { TimeFields, WHAT_A_TIME_NEEDS } from './TimeFields';

/** Gives a day's Workout a set time, or leaves it as Any Time. */
export function WorkoutTimeScreen({ route, navigation }: NativeStackScreenProps<Screens, 'WorkoutTime'>) {
  const { workout, isOver, hasRepeating, setTime } = usePlan(route.params.day);
  const { settings } = useSettings();
  const { notifications } = usePhone();
  const [isSet, setIsSet] = useState(Boolean(workout?.time));
  const [entry, setEntry] = useState<TimeEntry>(
    workout?.time ? entryFor(workout.time) : { hour: '', minute: '', half: 'am' },
  );
  const [days, setDays] = useState<'this' | 'weekday' | 'all'>('this');
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const time = timeFrom(entry);

  function saveTime() {
    if (isSet && time === null) {
      setHasTriedToSave(true);
      return;
    }
    setTime(isSet ? time : null, days);
    navigation.goBack();
    // Whoever sets a time sees why the app wants to notify them
    if (isSet && settings.reminders.workout) void notifications.requestAccess();
  }

  if (isOver) return <DayOver onClose={navigation.goBack} />;
  const dayLabels = {
    this: 'Just this day',
    weekday: `This and future ${WEEKDAYS[weekdayOf(route.params.day)]}s`,
    all: 'This and all future days',
  };
  return (
    <FormScreen
      title="Time"
      subtitle="When to do this workout"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && isSet && time === null && <Missing items={WHAT_A_TIME_NEEDS} />}
          <Button label="Save" kind="main" onPress={saveTime} />
        </>
      }
    >
      <Label>When</Label>
      <Choices>
        <Choice role="radio" label="Any time" tint={tints.chest} isChosen={!isSet} onPress={() => setIsSet(false)} />
        <Choice role="radio" label="At a set time" tint={tints.chest} isChosen={isSet} onPress={() => setIsSet(true)} />
      </Choices>
      {isSet && <TimeFields entry={entry} onChange={setEntry} />}
      {hasRepeating && (
        <>
          <Label>On which days</Label>
          <Choices>
            {(['this', 'weekday', 'all'] as const).map((each) => (
              <Choice
                key={each}
                role="radio"
                label={dayLabels[each]}
                tint={tints.legs}
                isChosen={each === days}
                onPress={() => setDays(each)}
              />
            ))}
          </Choices>
        </>
      )}
    </FormScreen>
  );
}
