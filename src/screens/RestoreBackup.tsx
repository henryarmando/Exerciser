import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRestoreBackup, type RestoringState } from '../data/useRestoreBackup';
import type { Backup } from '../data/backup';
import type { SavedData } from '../data/savedData';
import { Button } from '../look/Button';
import { FormScreen } from '../look/Form';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { dayInWords, type Day } from '../plan/day';
import { timeInWords } from '../plan/timeOfDay';
import { hasResults } from '../session/session';

const problems: Record<Exclude<RestoringState['state'], 'choosing' | 'opening' | 'ready'>, string> = {
  'too-new': 'This backup was made by a newer version of Exerciser. Install the latest version, then restore it.',
  damaged: "This backup is damaged or incomplete, so it can't be restored. Try another copy of it, or an older backup.",
  unrelated: `This file isn't an Exerciser backup. Look for one with a name like "Exerciser backup 2026-12-24.json".`,
  tooLarge: 'This file is too large to be an Exerciser backup.',
  unopened: "The file couldn't be opened. If it's kept online, check your connection, or copy it to this phone first.",
  unstored: "The backup couldn't be stored, perhaps because this phone is full. Free some space, then try again.",
};

interface RestoreBackupProps {
  onCancel(): void;
  /** What will be gone, in place of what the app has now. */
  here: ReactNode;
  /** A way to keep that. */
  saveFirst: ReactNode;
}

/** Lets the user choose a backup, shows what is in it, and asks before it replaces everything. */
export function RestoreBackup({ onCancel, here, saveFirst }: RestoreBackupProps) {
  const { now, choose, replaceWith } = useRestoreBackup();
  if (now.state === 'ready') {
    const { backup } = now;
    return (
      <FormScreen
        title="Replace?"
        subtitle="This can't be undone"
        onCancel={onCancel}
        footer={<Button label="Replace everything" kind="main" onPress={() => replaceWith(backup)} />}
      >
        <Words size={18} style={styles.message}>
          Restoring puts what is in the backup in place of everything in the app now: exercises, plans, workouts, goals
          and settings.
        </Words>
        <Holding title="In the backup">
          <Words size={17} style={styles.line}>
            Made on {madeInWords(backup)}
          </Words>
          <Contents data={backup.data} />
          {backup.data.sessionInProgress && (
            <Words size={17} style={styles.line}>
              A workout was still going on. You can carry on with it today if it's from today. Otherwise it's kept as
              ended early.
            </Words>
          )}
        </Holding>
        <Holding title="In the app now, and will be gone">{here}</Holding>
        <View style={styles.saveFirst}>{saveFirst}</View>
      </FormScreen>
    );
  }
  return (
    <FormScreen
      title="Restore"
      subtitle="From a backup you saved"
      onCancel={onCancel}
      footer={
        <Button label={now.state === 'opening' ? 'Opening…' : 'Choose a backup'} kind="main" onPress={() => void choose()} />
      }
    >
      <Words size={18} style={styles.message}>
        Choose a backup file. It has a name like "Exerciser backup 2026-12-24.json". You'll see what's in it before
        anything is replaced.
      </Words>
      {now.state !== 'choosing' && now.state !== 'opening' && (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Words size={18} weight="bold" style={styles.message}>
            {problems[now.state]}
          </Words>
          <Words size={18} style={styles.message}>
            Nothing in the app has been changed.
          </Words>
        </View>
      )}
    </FormScreen>
  );
}

function Holding({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  return (
    <View style={[styles.holding, { backgroundColor: colors.softGround }]}>
      <Words accessibilityRole="header" size={18} weight="bold">
        {title}
      </Words>
      {children}
    </View>
  );
}

/** How much there is, so that the user can tell one from the other. */
export function Contents({ data: { sessions, exercises } }: { data: SavedData }) {
  const days = Object.values(sessions).filter(hasResults).map(({ day }) => day).sort();
  const last = days.at(-1);
  return (
    <>
      <Words size={17} style={styles.line}>
        {last ? `${count(days.length, 'workout')} done, the last on ${dateInWords(last)}` : 'No workouts done yet'}
      </Words>
      <Words size={17} style={styles.line}>
        {count(exercises.length, 'exercise')} in the library
      </Words>
    </>
  );
}

const count = (number: number, one: string) => `${number} ${number === 1 ? one : `${one}s`}`;
const dateInWords = (day: Day) => `${dayInWords(day)} ${day.slice(0, 4)}`;

/** "Thursday 24 December 2026 at 9:00 am" */
export const madeInWords = ({ madeOn, madeAt }: Backup) => `${dateInWords(madeOn)} at ${timeInWords(madeAt)}`;

const styles = StyleSheet.create({
  message: { lineHeight: 25, marginTop: 10, marginLeft: 4 },
  holding: { marginTop: 18, borderRadius: 30, padding: 22, gap: 6 },
  saveFirst: { marginTop: 14 },
  line: { lineHeight: 24 },
});
