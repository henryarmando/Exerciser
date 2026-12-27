import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';

import type { Screens } from '../App';
import { backupOf } from '../data/backup';
import { useSavedDataStore } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { FormScreen } from '../look/Form';
import { Words } from '../look/Words';
import { useSession } from '../session/SessionContext';
import { Contents, RestoreBackup } from './RestoreBackup';
import { SaveBackup } from './SaveBackup';

export function RestoreBackupScreen({ navigation }: NativeStackScreenProps<Screens, 'RestoreBackup'>) {
  const saved = useSavedDataStore();
  const { session } = useSession();
  if (session) {
    return (
      <FormScreen
        title="Restore"
        subtitle="After your workout"
        onCancel={navigation.goBack}
        footer={<Button label="Go back" kind="main" onPress={navigation.goBack} />}
      >
        <Words size={18} style={styles.message}>
          You’re in the middle of a workout, and restoring replaces everything. Finish the workout or end it first.
        </Words>
      </FormScreen>
    );
  }
  return (
    <RestoreBackup
      onCancel={navigation.goBack}
      here={
        <>
          <Contents data={saved.current()} />
          <SaveBackup label="Save a backup of it first" make={(now) => backupOf(saved.current(), now)} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({ message: { lineHeight: 25, marginTop: 10, marginLeft: 4 } });
