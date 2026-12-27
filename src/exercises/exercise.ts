export const CATEGORIES = ['Chest', 'Legs', 'Arms', 'Cardio', 'Abdomen'] as const;
export type Category = (typeof CATEGORIES)[number];

export const TRACKING_TYPES = ['reps', 'time', 'distance'] as const;
export type TrackingType = (typeof TRACKING_TYPES)[number];
export const trackingLabels: Record<TrackingType, string> = { reps: 'Reps', time: 'Time', distance: 'Distance' };
/** What a form still needs, in words that complete "Add ...". */
export const missingAmounts: Record<TrackingType, string> = { reps: 'the reps', time: 'a time', distance: 'a distance' };
/** Reps, seconds and metres, each on its own. One that was never measured isn't there. */
export type Amounts = Partial<Record<TrackingType, number>>;

export interface Exercise {
  /** Never reused, even after the Exercise is deleted. */
  id: number;
  name: string;
  description: string;
  category: Category;
  trackingTypes: TrackingType[];
}

/** An Exercise being written, which may still be missing something. */
export interface ExerciseDraft {
  name: string;
  description: string;
  category: Category | null;
  trackingTypes: TrackingType[];
}

export type CompleteDraft = ExerciseDraft & { category: Category };

/** What the draft still needs before it can be saved, in words that complete "Add ...". */
export function missingFrom(draft: ExerciseDraft): string[] {
  const missing = [];
  if (!draft.name.trim()) missing.push('a name');
  if (!draft.category) missing.push('a category');
  if (draft.trackingTypes.length === 0) missing.push('a way to track it');
  return missing;
}

export function isComplete(draft: ExerciseDraft): draft is CompleteDraft {
  return missingFrom(draft).length === 0;
}
