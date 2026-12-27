import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';

import type { Screens } from '../App';
import { Button } from '../look/Button';
import { FormScreen, Missing } from '../look/Form';
import { entryFor, timeFrom } from '../plan/timeOfDay';
import { useSettings } from '../settings/useSettings';
import { TimeFields, WHAT_A_TIME_NEEDS } from './TimeFields';

/** Changes when the evening nudge comes. */
export function EveningTimeScreen({ navigation }: NativeStackScreenProps<Screens, 'EveningTime'>) {
  const { settings, change } = useSettings();
  const [entry, setEntry] = useState(() => entryFor(settings.reminders.eveningTime));
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const eveningTime = timeFrom(entry);

  function saveTime() {
    if (eveningTime === null) {
      setHasTriedToSave(true);
      return;
    }
    change({ reminders: { ...settings.reminders, eveningTime } });
    navigation.goBack();
  }

  return (
    <FormScreen
      title="Time"
      subtitle="When the evening nudge comes"
      onCancel={navigation.goBack}
      footer={
        <>
          {hasTriedToSave && eveningTime === null && <Missing items={WHAT_A_TIME_NEEDS} />}
          <Button label="Save" kind="main" onPress={saveTime} />
        </>
      }
    >
      <TimeFields entry={entry} onChange={setEntry} />
    </FormScreen>
  );
}
