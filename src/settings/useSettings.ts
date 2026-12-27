import { useSavedData } from '../data/SavedDataContext';
import type { Settings } from './settings';

export function useSettings() {
  const { data, save } = useSavedData();
  const { settings } = data;
  return {
    settings,
    change: (changes: Partial<Settings>) => save({ settings: { ...settings, ...changes } }),
  };
}
