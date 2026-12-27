import { Columns } from '../look/charts/Columns';
import { partsOf, type Period } from '../periods/period';
import { periodInWords, shortNameOf } from '../periods/words';
import type { Day } from '../plan/day';

interface PeriodColumnsProps {
  /** What is measured, for a screen reader: "Workout time" */
  title: string;
  period: Period;
  today: Day;
  valueIn(part: Period): number;
  inWords(value: number): string;
}

/** A chart of a week or month by day, or of a year by month. */
export function PeriodColumns({ title, period, today, valueIn, inWords }: PeriodColumnsProps) {
  const parts = partsOf(period);
  const columns = parts.map((part, index) => ({
    name: periodInWords(part, today),
    // The days of a month are too close together to name them all
    shortName: period.kind === 'month' && index % 7 !== 0 ? null : shortNameOf(part, period),
    value: valueIn(part),
  }));
  return <Columns title={`${title} by ${parts[0].kind}`} columns={columns} inWords={inWords} />;
}
