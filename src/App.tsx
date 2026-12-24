import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { SavedDataProvider } from './data/SavedDataContext';
import { TabBar } from './look/TabBar';
import type { Phone } from './phone/Phone';
import { PhoneProvider } from './phone/PhoneContext';
import { CalendarScreen } from './screens/CalendarScreen';
import { ExercisesScreen } from './screens/ExercisesScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';

const Tabs = createBottomTabNavigator();

export function App({ phone }: { phone: Phone }) {
  return (
    <PhoneProvider value={phone}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SavedDataProvider>
          {/* Dark icons, because the header behind them is coral in both modes */}
          <StatusBar style="dark" />
          <NavigationContainer documentTitle={{ enabled: false }}>
            <Tabs.Navigator
              initialRouteName="Today"
              backBehavior="initialRoute"
              screenOptions={{ headerShown: false }}
              tabBar={(props) => <TabBar {...props} />}
            >
              <Tabs.Screen name="Calendar" component={CalendarScreen} />
              <Tabs.Screen name="Exercises" component={ExercisesScreen} />
              <Tabs.Screen name="Today" component={TodayScreen} />
              <Tabs.Screen name="Reports" component={ReportsScreen} />
              <Tabs.Screen name="Settings" component={SettingsScreen} />
            </Tabs.Navigator>
          </NavigationContainer>
        </SavedDataProvider>
      </SafeAreaProvider>
    </PhoneProvider>
  );
}
