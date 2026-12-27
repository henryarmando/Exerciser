import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copyOfUnreadable } from '../data/backup';
import { Button } from '../look/Button';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePhone } from '../phone/PhoneContext';
import { RestoreBackup } from './RestoreBackup';
import { SaveBackup } from './SaveBackup';

const messages = {
  'too-new':
    'It was saved by a newer version of Exerciser. Install the latest version to open it. Nothing has been lost.',
  damaged:
    'The saved file is damaged. Nothing has been changed or deleted. If you have a backup, you can go back to that.',
};

export function UnreadableDataScreen({ reason }: { reason: keyof typeof messages }) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const { storage } = usePhone();
  const [isRestoring, setIsRestoring] = useState(false);
  const saveCopy = <SaveBackup label="Save a copy of it first" make={(now) => copyOfUnreadable(storage.read() ?? '', now)} />;

  if (isRestoring) {
    return (
      <RestoreBackup
        onCancel={() => setIsRestoring(false)}
        here={
          <>
            <Words size={17} style={styles.line}>
              {reason === 'too-new'
                ? 'Data that only a newer version of Exerciser can open. Installing that keeps it.'
                : 'Data that can’t be opened. Nobody can say how much of it is left.'}
            </Words>
            {saveCopy}
          </>
        }
      />
    );
  }
  return (
    <ScrollView
      style={{ backgroundColor: colors.ground }}
      contentContainerStyle={[styles.screen, { paddingTop: top + 26, paddingBottom: bottom + 26 }]}
    >
      <Words accessibilityRole="header" size={32} weight="bold" style={styles.title}>
        Your data can't be opened
      </Words>
      <Words size={17} color={colors.quietText} style={styles.message}>
        {messages[reason]}
      </Words>
      <Button label="Restore a backup" onPress={() => setIsRestoring(true)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26 },
  title: { letterSpacing: -1 },
  message: { marginTop: 12, marginBottom: 28, lineHeight: 24 },
  line: { lineHeight: 24 },
});
