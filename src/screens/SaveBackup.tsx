import { StyleSheet, View } from 'react-native';

import type { FileToSave } from '../data/backup';
import { useSaveBackup } from '../data/useSaveBackup';
import { Button } from '../look/Button';
import { Words } from '../look/Words';
import type { SavedFile } from '../phone/Phone';

const outcomes: Record<SavedFile | 'saving', string> = {
  saving: 'Saving…',
  saved: "✓ Saved, and checked that it's complete.",
  cancelled: 'Nothing was saved.',
  noSpace: "Not saved: there isn't enough space there. Free some up, or choose another place.",
  failed: 'Not saved: something went wrong there. Try again, or choose another place, such as Downloads.',
  unsure: "The file couldn't be checked, so don't rely on it. Save another one somewhere else, such as Downloads.",
};

interface SaveBackupProps {
  label: string;
  /** Makes the file when the button is pressed. */
  make(now: Date): FileToSave;
  /** What to say until the button is pressed, if anything. */
  before?: string | null;
}

/** A button that saves a file where the user chooses, and how that went. */
export function SaveBackup({ label, make, before = null }: SaveBackupProps) {
  const { state, save } = useSaveBackup();
  const message = state ? outcomes[state] : before;
  return (
    <View style={styles.all}>
      <Button label={label} onPress={() => void save(make)} />
      {message && (
        <Words accessibilityRole="alert" accessibilityLiveRegion="polite" size={16} weight="semiBold" style={styles.message}>
          {message}
        </Words>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 10 },
  message: { marginLeft: 4, lineHeight: 23 },
});
