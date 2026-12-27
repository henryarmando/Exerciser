import { dayOf, type Day } from '../plan/day';
import type { TimeOfDay } from '../plan/timeOfDay';
import { isWhole } from './checkData';
import { parse, upgraded, type SavedData } from './savedData';

/** How a backup is written, apart from the saved data in it, which has a version of its own. */
const FORMAT = 1;
/** What every backup starts with, so that one cut short is still known as one. */
const START = '{"exerciserBackup":';

export interface Backup {
  /** By the clock of the phone it was made on. */
  madeOn: Day;
  madeAt: TimeOfDay;
  /** Brought up to this version of the app. */
  data: SavedData;
}

export interface FileToSave {
  name: string;
  text: string;
}

export type ReadBackup =
  | { state: 'ready'; backup: Backup }
  /** Made by a later version of the app. */
  | { state: 'too-new' }
  /** A backup, but not as it was made. */
  | { state: 'damaged' }
  | { state: 'unrelated' };

/** Everything the app keeps, as a file. */
export function backupOf(data: object, now: Date): FileToSave {
  const day = dayOf(now);
  const saved = JSON.stringify(data);
  const about = `${FORMAT},"madeOn":"${day}","madeAt":"${now.toTimeString().slice(0, 5)}","checksum":${checksumOf(saved)}`;
  return { name: `Exerciser backup ${day}.json`, text: `${START}${about},"data":${saved}}` };
}

/**
 * Data this version of the app can't open, as a file. What a newer version saved is good data, which
 * that version can restore. Anything else is kept exactly as it is.
 */
export function copyOfUnreadable(text: string, now: Date): FileToSave {
  if (parse(text).state === 'too-new') return backupOf(JSON.parse(text), now);
  return { name: `Exerciser damaged data ${dayOf(now)}.json`, text };
}

/** Reads a file that could be anything. Only `ready` is safe to replace the app's own data with. */
export function readBackup(text: string): ReadBackup {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    // An empty one is what is left if the phone gave up before anything was written
    return { state: text.startsWith(START) || text.trim() === '' ? 'damaged' : 'unrelated' };
  }
  if (typeof file !== 'object' || file === null || !('exerciserBackup' in file)) return { state: 'unrelated' };
  try {
    return readParts(file);
  } catch {
    return { state: 'damaged' }; // So strange that even looking at it fails
  }
}

function readParts(file: any): ReadBackup {
  if (file.exerciserBackup > FORMAT) return { state: 'too-new' };
  const { madeOn, madeAt, checksum, data } = file;
  if (file.exerciserBackup !== FORMAT || checksumOf(JSON.stringify(data) ?? '') !== checksum) return { state: 'damaged' };
  const loaded = upgraded(data);
  if (loaded.state !== 'ready') return loaded;
  const isDated = /^\d{4}-(0[1-9]|1[0-2])-\d\d$/.test(madeOn) && /^\d\d:\d\d$/.test(madeAt);
  if (!isDated || !isWhole(loaded.data)) return { state: 'damaged' };
  return { state: 'ready', backup: { madeOn, madeAt, data: loaded.data } };
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  return value;
});

/** The CRC-32 of a text in UTF-16, to notice a file that changed on its way, where it still looks right. */
function checksumOf(text: string) {
  let crc = 0xffffffff;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ code) & 0xff];
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ (code >>> 8)) & 0xff];
  }
  return (crc ^ 0xffffffff) >>> 0;
}
