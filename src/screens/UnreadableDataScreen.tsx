import { StyleSheet, View } from 'react-native';

import { useColors } from '../look/theme';
import { Words } from '../look/Words';

const messages = {
  'too-new': 'It was saved by a newer version of Exerciser. Install the latest version to open it.',
  damaged: 'The saved file is damaged. Nothing has been changed or deleted.',
};

export function UnreadableDataScreen({ reason }: { reason: keyof typeof messages }) {
  const colors = useColors();
  return (
    <View style={[styles.screen, { backgroundColor: colors.ground }]}>
      <Words accessibilityRole="header" size={32} weight="bold" style={styles.title}>
        Your data can't be opened
      </Words>
      <Words size={17} color={colors.quietText} style={styles.message}>
        {messages[reason]}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 26 },
  title: { letterSpacing: -1 },
  message: { marginTop: 12, lineHeight: 24 },
});
