import { useState } from 'react';

import type { SavedFile } from '../phone/Phone';
import { usePhone } from '../phone/PhoneContext';
import type { FileToSave } from './backup';

/** Saves a file where the user chooses, one at a time, and tells how it went. */
export function useSaveBackup() {
  const { backupFiles, clock } = usePhone();
  const [state, setState] = useState<'saving' | SavedFile | null>(null);

  async function save(make: (now: Date) => FileToSave) {
    if (state === 'saving') return;
    setState('saving');
    try {
      const { name, text } = make(clock.now());
      setState(await backupFiles.save(name, text));
    } catch {
      setState('failed');
    }
  }

  return { state, save };
}
