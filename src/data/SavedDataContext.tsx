import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from 'react';

import type { Storage } from '../phone/Phone';
import { usePhone } from '../phone/PhoneContext';
import { UnreadableDataScreen } from '../screens/UnreadableDataScreen';
import { parse, type SavedData } from './savedData';

/**
 * What the app has saved. It is kept outside the screens, because a Session also saves
 * while the phone is locked and nothing is being drawn.
 */
export interface SavedDataStore {
  /** Always the latest, and the same object until something changes. */
  current(): SavedData;
  save(changes: Partial<Omit<SavedData, 'version'>>): void;
  onChange(listener: () => void): () => void;
}

const SavedDataContext = createContext<SavedDataStore | null>(null);

/** Loads what the app saved last time. If that can't be read, it is left untouched. */
export function SavedDataProvider({ children }: { children: ReactNode }) {
  const { storage } = usePhone();
  const [opened] = useState(() => {
    const loaded = parse(storage.read());
    return loaded.state === 'ready' ? createStore(storage, loaded.data) : loaded.state;
  });
  if (typeof opened === 'string') return <UnreadableDataScreen reason={opened} />;
  return <SavedDataContext.Provider value={opened}>{children}</SavedDataContext.Provider>;
}

function createStore(storage: Storage, loaded: SavedData): SavedDataStore {
  let data = loaded;
  const listeners = new Set<() => void>();
  return {
    current: () => data,
    save(changes) {
      const changed = { ...data, ...changes };
      storage.write(JSON.stringify(changed));
      data = changed;
      listeners.forEach((listener) => listener());
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useSavedDataStore(): SavedDataStore {
  const store = useContext(SavedDataContext);
  if (!store) throw new Error('Saved data must be used inside SavedDataProvider');
  return store;
}

export function useSavedData() {
  const store = useSavedDataStore();
  return { data: useSyncExternalStore(store.onChange, store.current), save: store.save };
}
