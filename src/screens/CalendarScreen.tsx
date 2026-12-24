import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints } from '../look/theme';

export function CalendarScreen() {
  return (
    <TabScreen title="Calendar" subtitle="Your days at a glance">
      <EmptyState
        icon="calendar"
        tint={tints.legs}
        title="No workouts yet"
        message="The days you plan and the days you complete will show up here."
      />
    </TabScreen>
  );
}
