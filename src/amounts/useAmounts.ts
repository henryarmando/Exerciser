import { useMemo } from 'react';

import { useSettings } from '../settings/useSettings';
import { amountsIn } from './amounts';

/** Showing and typing amounts in the units the user chose. */
export function useAmounts() {
  const { units } = useSettings().settings;
  return useMemo(() => amountsIn(units), [units]);
}
