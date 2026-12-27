import { useSettings } from '../settings/useSettings';
import { amountsIn } from './amounts';

/** Showing and typing amounts in the units the user chose. */
export const useAmounts = () => amountsIn(useSettings().settings.units);
