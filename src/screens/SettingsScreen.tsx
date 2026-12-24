import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints, useColors } from '../look/theme';
import { Words } from '../look/Words';
import { usePhone } from '../phone/PhoneContext';
import { LockedPhoneTestScreen } from './LockedPhoneTestScreen';

export function SettingsScreen() {
  const { appVersion } = usePhone();
  const colors = useColors();
  const [isTesting, setIsTesting] = useState(false);

  if (isTesting) return <LockedPhoneTestScreen onClose={() => setIsTesting(false)} />;
  return (
    <TabScreen title="Settings" subtitle={`Version ${appVersion}`}>
      <EmptyState
        icon="settings"
        tint={tints.abdomen}
        title="Nothing to set up"
        message="Exerciser follows your phone's dark mode and reduced motion. More choices will appear here."
      />
      {/* TEMPORARY (ticket #3) */}
      <Pressable
        accessibilityRole="button"
        onPress={() => setIsTesting(true)}
        style={[styles.test, { backgroundColor: colors.softGround }]}
      >
        <Words size={16} weight="bold">
          Locked-phone test
        </Words>
      </Pressable>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  test: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
