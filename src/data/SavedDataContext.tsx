import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { useWhileShowing } from '../look/Showing';
import type { Storage } from '../phone/Phone';
import { usePhone } from '../phone/PhoneContext';
import { UnreadableDataScreen } from '../screens/UnreadableDataScreen';
import type { Backup } from './backup';
import { parse, type Loaded, type SavedData } from './savedData';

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

interface Restoring {
  /** The backup all data came from, if one was restored since the app was opened. */
  restored: Backup | null;
  /** Replaces everything, and opens the app anew on it. If the phone can't store it, this throws and changes nothing. */
  restore(backup: Backup): void;
}

const RestoringContext = createContext<Restoring | null>(null);

type Store = ReturnType<typeof createStore>;

interface Opened {
  /** Tells one from the next, so that nothing on screen or going on outlives the data it is about. */
  id: number;
  /** Or why the data can't be read. */
  data: Store | Exclude<Loaded['state'], 'ready'>;
  restored: Backup | null;
}

/** Loads what the app saved last time. If that can't be read, it is left untouched. */
export function SavedDataProvider({ children }: { children: ReactNode }) {
  const { storage } = usePhone();
  const [opened, setOpened] = useState((): Opened => {
    const loaded = parse(storage.read());
    const data = loaded.state === 'ready' ? createStore(storage, loaded.data) : loaded.state;
    return { id: 0, data, restored: null };
  });
  const { id, data } = opened;
  const restoring = useMemo(
    (): Restoring => ({
      restored: opened.restored,
      restore(backup) {
        storage.write(JSON.stringify(backup.data));
        if (typeof opened.data !== 'string') opened.data.close();
        setOpened({ id: opened.id + 1, data: createStore(storage, backup.data), restored: backup });
      },
    }),
    [storage, opened],
  );
  return (
    <RestoringContext.Provider value={restoring}>
      {typeof data === 'string' ? (
        <UnreadableDataScreen reason={data} />
      ) : (
        <SavedDataContext.Provider key={id} value={data}>
          {children}
        </SavedDataContext.Provider>
      )}
    </RestoringContext.Provider>
  );
}

function createStore(storage: Storage, loaded: SavedData) {
  let data = loaded;
  let isClosed = false;
  const listeners = new Set<() => void>();
  const textOf = createWriter();
  return {
    current: () => data,
    save(changes: Partial<Omit<SavedData, 'version'>>) {
      if (isClosed) return;
      const changed = { ...data, ...changes };
      storage.write(textOf(changed));
      data = changed;
      listeners.forEach((listener) => listener());
    },
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** All data has been replaced, so whatever still wants to save something here is too late. */
    close: () => void (isClosed = true),
  };
}

/**
 * Writes the data as JSON, but each of its parts only when it is another object than last time. A year
 * of Sessions takes far longer to write than the few things that change during a Session.
 */
function createWriter() {
  const written = new Map<string, { part: unknown; text: string }>();
  return (data: SavedData) => {
    const parts = Object.entries(data).flatMap(([key, part]) => {
      if (part === undefined) return []; // As JSON has it
      const last = written.get(key);
      const text = last && last.part === part ? last.text : `${JSON.stringify(key)}:${JSON.stringify(part)}`;
      written.set(key, { part, text });
      return text;
    });
    return `{${parts.join(',')}}`;
  };
}

export function useSavedDataStore(): SavedDataStore {
  const store = useContext(SavedDataContext);
  if (!store) throw new Error('Saved data must be used inside SavedDataProvider');
  return store;
}

export function useSavedData() {
  const store = useSavedDataStore();
  return { data: useWhileShowing(store.onChange, store.current), save: store.save };
}

export function useRestoring(): Restoring {
  const restoring = useContext(RestoringContext);
  if (!restoring) throw new Error('Backups must be restored inside SavedDataProvider');
  return restoring;
}
