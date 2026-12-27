import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer, StackActions, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { SavedDataProvider, useRestoring } from './data/SavedDataContext';
import { ReachedGoalsProvider } from './goals/ReachedGoalsContext';
import { Screen } from './look/Showing';
import { TabBar } from './look/TabBar';
import type { GoalKey } from './goals/goal';
import type { Phone } from './phone/Phone';
import { PhoneProvider, useAppearance, usePhone } from './phone/PhoneContext';
import type { Period } from './periods/period';
import type { Day } from './plan/day';
import { useScheduledReminders } from './reminders/useScheduledReminders';
import { CalendarScreen } from './screens/CalendarScreen';
import { ChooseExerciseScreen } from './screens/ChooseExerciseScreen';
import { ChooseGoalExerciseScreen } from './screens/ChooseGoalExerciseScreen';
import { CorrectResultScreen } from './screens/CorrectResultScreen';
import { DayScreen } from './screens/DayScreen';
import { EndEarlyScreen } from './screens/EndEarlyScreen';
import { EveningTimeScreen } from './screens/EveningTimeScreen';
import { ExerciseFormScreen } from './screens/ExerciseFormScreen';
import { ExerciseItemScreen } from './screens/ExerciseItemScreen';
import { ExerciseReportScreen } from './screens/ExerciseReportScreen';
import { ExercisesScreen } from './screens/ExercisesScreen';
import { GoalFormScreen } from './screens/GoalFormScreen';
import { GoalsScreen } from './screens/GoalsScreen';
import { HandLogItemScreen } from './screens/HandLogItemScreen';
import { HandLogScreen } from './screens/HandLogScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { ReorderScreen } from './screens/ReorderScreen';
import { RestLengthScreen } from './screens/RestLengthScreen';
import { RestoreBackupScreen } from './screens/RestoreBackupScreen';
import { RestoredScreen } from './screens/RestoredScreen';
import { RestScreen } from './screens/RestScreen';
import { ResumeScreen } from './screens/ResumeScreen';
import { SessionScreen } from './screens/SessionScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import { WorkoutTimeScreen } from './screens/WorkoutTimeScreen';
import type { SessionExercise } from './session/session';
import { SessionProvider, useInterruptedSession } from './session/SessionContext';

/** One of a day's Workouts, by its slot. See `SavedData`. */
export interface WorkoutKey {
  day: Day;
  slot: number;
}

/** The screens that open over the tabs, and what each needs to be told. */
export type Screens = {
  Tabs: { screen: string } | undefined;
  /** What was planned and done on a day, opened from the calendar. */
  Day: { day: Day };
  /** Without an Exercise, it makes a new one. */
  ExerciseForm: { exerciseId?: number };
  /**
   * The screens that plan a day work the same for any day. With `logAs`, the Exercise goes into the
   * Session being logged by hand instead of the plan, under that id.
   */
  ChooseExercise: WorkoutKey & { logAs?: number };
  /** Plans an Exercise from the library, or edits one already planned. */
  ExerciseItem: WorkoutKey & ({ exerciseId: number } | { itemId: number });
  Rest: WorkoutKey & { itemId: number };
  WorkoutTime: WorkoutKey;
  /** The Session of this Workout: guides through it, and shows how it went once it is over. */
  Session: WorkoutKey;
  /** Changes the order of what is left of the Session in progress. */
  Reorder: undefined;
  /** Corrects what was done, in a Session in progress or one that is over. */
  CorrectResult: WorkoutKey & { itemId: number };
  /** How one Exercise is going. It starts at this period, or else at this week. */
  ExerciseReport: { exerciseId: number; period?: Period };
  EndEarly: undefined;
  RestLength: undefined;
  /** When the evening nudge comes. */
  EveningTime: undefined;
  RestoreBackup: undefined;
  /** Says that a backup has been restored. */
  Restored: undefined;
  /** For a new Goal, from the tab with all of them. */
  ChooseGoalExercise: undefined;
  /** Without a Goal, it sets a new one. */
  GoalForm: { exerciseId: number; goal?: Pick<GoalKey, 'every' | 'type'> };
  /** Logs or edits a Hand-Logged Session. `changed` is what a screen on top of it came back with. */
  HandLog: WorkoutKey & { changed?: { id: number; item: SessionExercise | null } };
  /** What was done of one Exercise in it: one already there, or a new one under this id. */
  HandLogItem: WorkoutKey & ({ item: SessionExercise } | { exerciseId: number; id: number });
};

const Stack = createNativeStackNavigator<Screens>();
const Tabs = createBottomTabNavigator();

export function App({ phone }: { phone: Phone }) {
  return (
    <GestureHandlerRootView>
      <PhoneProvider value={phone}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SavedDataProvider>
            <ReachedGoalsProvider>
              <SessionProvider>
                {/* Dark icons, because the header behind them is coral in both modes */}
                <StatusBar style="dark" />
                <Opened />
              </SessionProvider>
            </ReachedGoalsProvider>
          </SavedDataProvider>
        </SafeAreaProvider>
      </PhoneProvider>
    </GestureHandlerRootView>
  );
}

/** An interrupted Session comes before everything else, so it can't be missed or replaced. */
function Opened() {
  const { interrupted } = useInterruptedSession();
  const [decidedOn, setDecidedOn] = useState<WorkoutKey | null>(null);
  const { reminders } = usePhone();
  const { restored } = useRestoring();
  const navigation = useNavigationContainerRef<Screens>();
  useScheduledReminders();
  useEffect(
    () =>
      reminders.onOpen(() => {
        if (navigation.isReady()) navigation.dispatch(StackActions.popTo('Tabs', { screen: 'Today' }));
      }),
    [reminders, navigation],
  );
  if (interrupted) return <ResumeScreen session={interrupted} onDecide={setDecidedOn} />;
  const first: { name: keyof Screens; params?: object } | null =
    decidedOn !== null ? { name: 'Session', params: decidedOn } : restored && { name: 'Restored' };
  return (
    <NavigationContainer
      ref={navigation}
      documentTitle={{ enabled: false }}
      initialState={first ? { routes: [{ name: 'Tabs' }, first] } : undefined}
    >
      <AllScreens />
    </NavigationContainer>
  );
}

const inScreen = ({ children }: { children: ReactNode }) => <Screen>{children}</Screen>;

function AllScreens() {
  const { reducedMotion } = useAppearance();
  return (
    <Stack.Navigator
      screenLayout={inScreen}
      screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'slide_from_bottom' }}
    >
      <Stack.Screen name="Tabs" component={AllTabs} />
      <Stack.Screen name="Day" component={DayScreen} />
      <Stack.Screen name="ExerciseForm" component={ExerciseFormScreen} />
      <Stack.Screen name="ChooseExercise" component={ChooseExerciseScreen} />
      <Stack.Screen name="ExerciseItem" component={ExerciseItemScreen} />
      <Stack.Screen name="Rest" component={RestScreen} />
      <Stack.Screen name="WorkoutTime" component={WorkoutTimeScreen} />
      <Stack.Screen name="Session" component={SessionScreen} />
      <Stack.Screen name="Reorder" component={ReorderScreen} />
      <Stack.Screen name="CorrectResult" component={CorrectResultScreen} />
      <Stack.Screen name="ExerciseReport" component={ExerciseReportScreen} />
      <Stack.Screen name="EndEarly" component={EndEarlyScreen} />
      <Stack.Screen name="RestLength" component={RestLengthScreen} />
      <Stack.Screen name="EveningTime" component={EveningTimeScreen} />
      <Stack.Screen name="RestoreBackup" component={RestoreBackupScreen} />
      <Stack.Screen name="Restored" component={RestoredScreen} />
      <Stack.Screen name="ChooseGoalExercise" component={ChooseGoalExerciseScreen} />
      <Stack.Screen name="GoalForm" component={GoalFormScreen} />
      <Stack.Screen name="HandLog" component={HandLogScreen} />
      <Stack.Screen name="HandLogItem" component={HandLogItemScreen} />
    </Stack.Navigator>
  );
}

function AllTabs() {
  return (
    <Tabs.Navigator
      screenLayout={inScreen}
      initialRouteName="Today"
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="Calendar" component={CalendarScreen} />
      <Tabs.Screen name="Exercises" component={ExercisesScreen} />
      <Tabs.Screen name="Today" component={TodayScreen} />
      <Tabs.Screen name="Goals" component={GoalsScreen} />
      <Tabs.Screen name="Reports" component={ReportsScreen} />
      {/* Opened from Today. The bar has no room for it, but stays in reach. */}
      <Tabs.Screen name="Settings" component={SettingsScreen} />
    </Tabs.Navigator>
  );
}
