import { OneOf } from '../look/Form';
import { tints } from '../look/theme';
import type { Days } from '../plan/usePlan';

const OPTIONS: { value: Days; name: string }[] = [
  { value: 'this', name: 'Just this day' },
  { value: 'future', name: 'This and future days' },
];

/** Asks which days a change to something that Repeats is for. */
export function WhichDays({ days, onChoose }: { days: Days; onChoose(days: Days): void }) {
  return <OneOf label="Change it on" tint={tints.legs} options={OPTIONS} chosen={days} onChoose={onChoose} />;
}
