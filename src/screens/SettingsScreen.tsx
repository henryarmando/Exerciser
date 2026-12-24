import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints } from '../look/theme';
import { usePhone } from '../phone/PhoneContext';

export function SettingsScreen() {
  const { appVersion } = usePhone();
  return (
    <TabScreen title="Settings" subtitle={`Version ${appVersion}`}>
      <EmptyState
        icon="settings"
        tint={tints.abdomen}
        title="Nothing to set up"
        message="Exerciser follows your phone's dark mode and reduced motion. More choices will appear here."
      />
    </TabScreen>
  );
}
