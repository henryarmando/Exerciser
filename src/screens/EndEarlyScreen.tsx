import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import type { Screens } from '../App';
import { Button } from '../look/Button';
import { Field, FormScreen, Label } from '../look/Form';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useSession } from '../session/SessionContext';

/** Asks before ending a Session early. It waits, paused, while the user decides. */
export function EndEarlyScreen({ navigation }: NativeStackScreenProps<Screens, 'EndEarly'>) {
  const { session, pause, resume, endEarly } = useSession();
  const colors = useColors();
  const [reason, setReason] = useState('');
  const wasRunning = useRef(session?.pausedAt === null);

  useEffect(() => {
    pause();
    // However the user goes back, it carries on as it was
    return navigation.addListener('beforeRemove', () => {
      if (wasRunning.current) resume();
    });
  }, []); // Only on opening

  // Ended here, or by a timer that ran out just as this opened
  useEffect(() => {
    if (!session) navigation.goBack();
  }, [session, navigation]);

  return (
    <FormScreen
      title="End early?"
      subtitle="Paused while you decide"
      onCancel={navigation.goBack}
      footer={
        <>
          <Button label="End workout" kind="main" onPress={() => endEarly(reason.trim() || null)} />
          <Button label="Keep going" onPress={navigation.goBack} />
        </>
      }
    >
      <Words size={18} style={styles.message}>
        That's fine. Everything you have finished is kept.
      </Words>
      <Label>Reason</Label>
      <Field
        accessibilityLabel="Reason"
        value={reason}
        onChangeText={setReason}
        placeholder="Optional, such as feeling unwell"
        placeholderTextColor={colors.quietText}
        maxLength={200}
        multiline
        style={styles.reason}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  message: { lineHeight: 25, marginTop: 10, marginLeft: 4 },
  reason: { minHeight: 96, paddingVertical: 16, textAlignVertical: 'top' },
});
