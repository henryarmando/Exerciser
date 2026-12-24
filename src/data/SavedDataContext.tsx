import { createContext, useContext, useState, type ReactNode } from 'react';

import { usePhone } from '../phone/PhoneContext';
import { UnreadableDataScreen } from '../screens/UnreadableDataScreen';
import { parse, type SavedData } from './savedData';

interface SavedDataAccess {
  data: SavedData;
  save(changes: Partial<Omit<SavedData, 'version'>>): void;
}

const SavedDataContext = createContext<SavedDataAccess | null>(null);

/** Loads what the app saved last time. If that can't be read, it is left untouched. */
export function SavedDataProvider({ children }: { children: ReactNode }) {
  const { storage } = usePhone();
  const [loaded, setLoaded] = useState(() => parse(storage.read()));

  if (loaded.state !== 'ready') return <UnreadableDataScreen reason={loaded.state} />;

  const save: SavedDataAccess['save'] = (changes) => {
    const data = { ...loaded.data, ...changes };
    storage.write(JSON.stringify(data));
    setLoaded({ state: 'ready', data });
  };
  return <SavedDataContext.Provider value={{ data: loaded.data, save }}>{children}</SavedDataContext.Provider>;
}

export function useSavedData(): SavedDataAccess {
  const access = useContext(SavedDataContext);
  if (!access) throw new Error('useSavedData must be used inside SavedDataProvider');
  return access;
}
