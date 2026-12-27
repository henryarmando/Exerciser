import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { createContext, useContext } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copyOfUnreadable } from '../data/backup';
import { Button } from '../look/Button';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { useAppearance, usePhone } from '../phone/PhoneContext';
import { RestoreBackup } from './RestoreBackup';
import { SaveBackup } from './SaveBackup';

const messages = {
  'too-new':
    'It was saved by a newer version of Exerciser. Install the latest version to open it. Nothing has been lost.',
  damaged:
    'The saved file is damaged. Nothing has been changed or deleted. If you have a backup, you can go back to that.',
};

type Reason = keyof typeof messages;
type Screens = { Explained: undefined; Restore: undefined };

const Stack = createNativeStackNavigator<Screens>();
const ReasonContext = createContext<Reason>('damaged');

/** All there is of the app while its data can't be read: an explanation, and a way back to a backup. */
export function UnreadableDataScreen({ reason }: { reason: Reason }) {
  const { reducedMotion } = useAppearance();
  return (
    <ReasonContext.Provider value={reason}>
      <NavigationContainer documentTitle={{ enabled: false }}>
        <Stack.Navigator screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'slide_from_bottom' }}>
          <Stack.Screen name="Explained" component={Explained} />
          <Stack.Screen name="Restore" component={Restore} />
        </Stack.Navigator>
      </NavigationContainer>
    </ReasonContext.Provider>
  );
}

function Explained({ navigation }: NativeStackScreenProps<Screens, 'Explained'>) {
  const reason = useContext(ReasonContext);
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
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
      <Button label="Restore a backup" onPress={() => navigation.navigate('Restore')} />
    </ScrollView>
  );
}

function Restore({ navigation }: NativeStackScreenProps<Screens, 'Restore'>) {
  const reason = useContext(ReasonContext);
  const { storage } = usePhone();
  return (
    <RestoreBackup
      onCancel={navigation.goBack}
      here={
        <Words size={17} style={styles.line}>
          {reason === 'too-new'
            ? 'Data that only a newer version of Exerciser can open. Installing that keeps it.'
            : 'Data that can’t be opened. A copy of it may still be of use to someone who can repair it.'}
        </Words>
      }
      saveFirst={
        <SaveBackup label="Save a copy of it first" make={(now) => copyOfUnreadable(storage.read() ?? '', now)} />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26 },
  title: { letterSpacing: -1 },
  message: { marginTop: 12, marginBottom: 28, lineHeight: 24 },
  line: { lineHeight: 24 },
});
