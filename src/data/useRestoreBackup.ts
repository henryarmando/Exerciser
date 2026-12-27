import { useState } from 'react';

import { usePhone } from '../phone/PhoneContext';
import { dayOf } from '../plan/day';
import { remindersFrom } from '../reminders/reminders';
import { readBackup, type Backup, type ReadBackup } from './backup';
import { useRestoring } from './SavedDataContext';

export type RestoringState =
  | { state: 'choosing' | 'opening' }
  | { state: 'ready'; backup: Backup }
  /** Nothing has been changed. */
  | { state: Exclude<ReadBackup['state'], 'ready'> | 'tooLarge' | 'unopened' | 'unstored' };

/** Reads a backup the user chooses, and replaces everything with it once they agree. */
export function useRestoreBackup() {
  const { backupFiles, clock, notifications } = usePhone();
  const { restore } = useRestoring();
  const [now, setNow] = useState<RestoringState>({ state: 'choosing' });

  async function choose() {
    if (now.state === 'opening') return;
    setNow({ state: 'opening' });
    try {
      const file = await backupFiles.open();
      if (file.state === 'cancelled') setNow({ state: 'choosing' });
      else if (file.state === 'failed') setNow({ state: 'unopened' });
      else setNow(file.state === 'opened' ? readBackup(file.text) : { state: file.state });
    } catch {
      setNow({ state: 'unopened' });
    }
  }

  function replaceWith(backup: Backup) {
    try {
      restore(backup);
    } catch {
      setNow({ state: 'unstored' });
      return;
    }
    // A new phone hasn't been asked yet, and this may bring reminders with it
    if (remindersFrom(dayOf(clock.now()), backup.data).length > 0) void notifications.requestAccess();
  }

  return { now, choose, replaceWith };
}
