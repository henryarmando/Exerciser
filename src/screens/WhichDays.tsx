import { Choice, Choices, Label } from '../look/Form';
import { tints } from '../look/theme';
import type { Days } from '../plan/usePlan';

const labels: Record<Days, string> = { this: 'Just this day', future: 'This and future days' };

/** Asks which days a change to something that Repeats is for. */
export function WhichDays({ days, onChoose }: { days: Days; onChoose(days: Days): void }) {
  return (
    <>
      <Label>Change it on</Label>
      <Choices>
        {(['this', 'future'] as const).map((each) => (
          <Choice
            key={each}
            role="radio"
            label={labels[each]}
            tint={tints.legs}
            isChosen={each === days}
            onPress={() => onChoose(each)}
          />
        ))}
      </Choices>
    </>
  );
}
