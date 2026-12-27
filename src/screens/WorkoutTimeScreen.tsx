import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import type { Screens } from '../App';
import { Button } from '../look/Button';
import { FormScreen, Missing, OneOf } from '../look/Form';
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
  const { workout, isOver, hasRepeating, setTime } = usePlan(route.params.day, route.params.slot);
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
      <OneOf
        label="When"
        tint={tints.chest}
        options={[
          { value: false, name: 'Any time' },
          { value: true, name: 'At a set time' },
        ]}
        chosen={isSet}
        onChoose={setIsSet}
      />
      {isSet && <TimeFields entry={entry} onChange={setEntry} />}
      {hasRepeating && (
        <OneOf
          label="On which days"
          tint={tints.legs}
          options={[
            { value: 'this', name: 'Just this day' },
            { value: 'weekday', name: `This and future ${WEEKDAYS[weekdayOf(route.params.day)]}s` },
            { value: 'all', name: 'This and all future days' },
          ]}
          chosen={days}
          onChoose={setDays}
        />
      )}
    </FormScreen>
  );
}
