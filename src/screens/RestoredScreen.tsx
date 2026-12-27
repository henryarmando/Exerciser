import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSyncExternalStore } from 'react';
import { StyleSheet } from 'react-native';

import type { Screens } from '../App';
import { useRestoring, useSavedData } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { FormScreen } from '../look/Form';
import { Words } from '../look/Words';
import { usePhone } from '../phone/PhoneContext';
import { madeInWords } from './RestoreBackup';

/** The first thing to see once a backup has been restored. */
export function RestoredScreen({ navigation }: NativeStackScreenProps<Screens, 'Restored'>) {
  const { restored } = useRestoring();
  const { notifications, clock } = usePhone();
  const { workout, evening } = useSavedData().data.settings.reminders;
  // The question about it may still be on screen
  const isAllowed = useSyncExternalStore(clock.onTick, notifications.isAllowed);
  return (
    <FormScreen
      title="All restored"
      subtitle="Your backup is back"
      onCancel={navigation.goBack}
      footer={<Button label="Go to today" kind="main" onPress={navigation.goBack} />}
    >
      <Words size={18} style={styles.message}>
        {restored && `Everything is as it was on ${madeInWords(restored)}.`}
      </Words>
      {(workout || evening) && (
        <Words size={18} style={styles.message}>
          {isAllowed
            ? 'Your reminders are set again too.'
            : 'To get your reminders on this phone, turn on notifications in Settings.'}
        </Words>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({ message: { lineHeight: 25, marginTop: 10, marginLeft: 4 } });
