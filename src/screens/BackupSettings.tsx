import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Screens } from '../App';
import { backupOf } from '../data/backup';
import { useSavedDataStore } from '../data/SavedDataContext';
import { Button } from '../look/Button';
import { Section } from '../look/Section';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePhone } from '../phone/PhoneContext';
import { SaveBackup } from './SaveBackup';

export function BackupSettings() {
  const { navigate } = useNavigation<NativeStackNavigationProp<Screens>>();
  const saved = useSavedDataStore();
  const { backupFiles } = usePhone();
  const colors = useColors();
  const [wasCutOff] = useState(backupFiles.wasSaveCutOff);
  return (
    <Section title="Backup">
      <Words size={15} color={colors.quietText} style={styles.note}>
        Everything is kept on this phone only, and nothing is backed up automatically. If you lose the phone or remove
        the app, a backup is the only way to get your workouts back.
      </Words>
      <Words size={15} color={colors.quietText} style={styles.note}>
        Save one now and then, and keep it somewhere other than this phone. It holds everything you've planned and
        done, without a password.
      </Words>
      <View style={styles.buttons}>
        <SaveBackup
          label="Save a backup"
          make={(now) => backupOf(saved.current(), now)}
          before={
            wasCutOff ? "Your last backup wasn't saved, because the app was closed too soon. Please save it again." : null
          }
        />
        <Button label="Restore a backup" onPress={() => navigate('RestoreBackup')} />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 6, marginLeft: 4, marginBottom: 4, lineHeight: 21 },
  buttons: { gap: 12, marginTop: 6 },
});
