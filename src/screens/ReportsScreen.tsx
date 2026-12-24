import { EmptyState } from '../look/EmptyState';
import { TabScreen } from '../look/TabScreen';
import { tints } from '../look/theme';

export function ReportsScreen() {
  return (
    <TabScreen title="Reports" subtitle="How you're doing">
      <EmptyState
        icon="reports"
        tint={tints.cardio}
        title="Nothing to report yet"
        message="Once you've finished a workout, your totals, streak and personal bests will appear here."
      />
    </TabScreen>
  );
}
