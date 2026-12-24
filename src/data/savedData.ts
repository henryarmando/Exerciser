/**
 * Everything the app keeps, stored as one piece of text.
 *
 * When this shape changes, raise VERSION and turn older data into the new shape
 * in `parse`, so that installing an update never loses anything.
 */
export interface SavedData {
  version: typeof VERSION;
  welcomeDismissed: boolean;
}

const VERSION = 1;

const EMPTY: SavedData = { version: VERSION, welcomeDismissed: false };

export type Loaded =
  | { state: 'ready'; data: SavedData }
  | { state: 'too-new' } // Saved by a later version of the app
  | { state: 'damaged' };

export function parse(text: string | null): Loaded {
  if (text === null) return { state: 'ready', data: EMPTY };
  try {
    const data = JSON.parse(text);
    if (data?.version === VERSION) return { state: 'ready', data };
    if (data?.version > VERSION) return { state: 'too-new' };
  } catch {
    // Not JSON, so it's damaged
  }
  return { state: 'damaged' };
}
