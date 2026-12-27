import { useMemo, useState } from 'react';

import { isIn, periodAfter, periodOf, type Period, type PeriodKind } from '../periods/period';
import type { Day } from '../plan/day';
import { useSettings } from '../settings/useSettings';

/**
 * The period being looked at. It starts as this week, and follows today until the user looks back.
 * It can also start at another one.
 * Another kind of period stays at the same time: from March to the last week of March.
 */
export function usePeriod(today: Day, start?: Pick<Period, 'kind' | 'last'>) {
  const { weekStart } = useSettings().settings;
  const [kind, setKind] = useState<PeriodKind>(start?.kind ?? 'week');
  // The last day of an earlier period, or null for the one with today in it
  const [chosen, setChosen] = useState<Day | null>(start && start.last < today ? start.last : null);
  const day = chosen !== null && chosen < today ? chosen : today;
  const period = useMemo(() => periodOf(kind, day, weekStart), [kind, day, weekStart]);
  const show = (other: Period) => setChosen(isIn(other, today) ? null : other.last);

  return {
    period,
    isNow: isIn(period, today),
    changeKind: setKind,
    goBack: () => show(periodAfter(period, -1)),
    /** Never past today. */
    goForward: () => !isIn(period, today) && show(periodAfter(period, 1)),
  };
}
