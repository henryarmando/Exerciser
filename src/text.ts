/** Putting words together, whatever they are about. */

/** "1 set", "3 sets" */
export const plural = (count: number | string, one: string, many = `${one}s`) =>
  `${count} ${Number(count) === 1 ? one : many}`;

/** "week" becomes "Week" */
export const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
