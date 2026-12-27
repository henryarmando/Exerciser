import { StyleSheet } from 'react-native';

import { Button } from '../look/Button';
import { FormScreen } from '../look/Form';
import { Words } from '../look/Words';

/** Takes the place of a form that changes a day's plan, if it was still open when the day ended. */
export function DayOver({ onClose }: { onClose(): void }) {
  return (
    <FormScreen
      title="Day over"
      subtitle="It is past midnight"
      onCancel={onClose}
      footer={<Button label="Go back" kind="main" onPress={onClose} />}
    >
      <Words size={18} style={styles.message}>
        This was for a day that has just ended. Plans of past days stay as they were, so nothing was changed.
      </Words>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ message: { lineHeight: 25, marginTop: 10, marginLeft: 4 } });
