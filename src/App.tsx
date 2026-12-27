import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { SavedDataProvider } from './data/SavedDataContext';
import { TabBar } from './look/TabBar';
import type { Phone } from './phone/Phone';
import { PhoneProvider, useAppearance } from './phone/PhoneContext';
import type { Day } from './plan/day';
import { CalendarScreen } from './screens/CalendarScreen';
import { ChooseExerciseScreen } from './screens/ChooseExerciseScreen';
import { ExerciseFormScreen } from './screens/ExerciseFormScreen';
import { ExerciseItemScreen } from './screens/ExerciseItemScreen';
import { ExercisesScreen } from './screens/ExercisesScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { RestLengthScreen } from './screens/RestLengthScreen';
import { RestScreen } from './screens/RestScreen';
import { SessionScreen } from './screens/SessionScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import { WorkoutTimeScreen } from './screens/WorkoutTimeScreen';
import { SessionProvider } from './session/SessionContext';

/** The screens that open over the tabs, and what each needs to be told. */
export type Screens = {
  Tabs: undefined;
  /** Without an Exercise, it makes a new one. */
  ExerciseForm: { exerciseId?: number };
  /** The screens that plan a day work the same for any day. */
  ChooseExercise: { day: Day };
  /** Plans an Exercise from the library, or edits one already planned. */
  ExerciseItem: { day: Day; exerciseId: number } | { day: Day; itemId: number };
  Rest: { day: Day; itemId: number };
  WorkoutTime: { day: Day };
  /** The Session started on this day: guides through it, and shows how it went once it is over. */
  Session: { day: Day };
  RestLength: undefined;
};

const Stack = createNativeStackNavigator<Screens>();
const Tabs = createBottomTabNavigator();

export function App({ phone }: { phone: Phone }) {
  return (
    <GestureHandlerRootView>
      <PhoneProvider value={phone}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SavedDataProvider>
            <SessionProvider>
              {/* Dark icons, because the header behind them is coral in both modes */}
              <StatusBar style="dark" />
              <NavigationContainer documentTitle={{ enabled: false }}>
                <AllScreens />
              </NavigationContainer>
            </SessionProvider>
          </SavedDataProvider>
        </SafeAreaProvider>
      </PhoneProvider>
    </GestureHandlerRootView>
  );
}

function AllScreens() {
  const { reducedMotion } = useAppearance();
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'slide_from_bottom' }}
    >
      <Stack.Screen name="Tabs" component={AllTabs} />
      <Stack.Screen name="ExerciseForm" component={ExerciseFormScreen} />
      <Stack.Screen name="ChooseExercise" component={ChooseExerciseScreen} />
      <Stack.Screen name="ExerciseItem" component={ExerciseItemScreen} />
      <Stack.Screen name="Rest" component={RestScreen} />
      <Stack.Screen name="WorkoutTime" component={WorkoutTimeScreen} />
      <Stack.Screen name="Session" component={SessionScreen} />
      <Stack.Screen name="RestLength" component={RestLengthScreen} />
    </Stack.Navigator>
  );
}

function AllTabs() {
  return (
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
  );
}
