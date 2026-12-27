import { screen, within } from '@testing-library/react-native';

import { choose, tap, type } from './openApp';

type Element = ReturnType<typeof screen.getByText>;

/** What the Workout says, from top to bottom of the screen. Screen readers must meet it in that order too. */
export function workout() {
  const rows = within(screen.getByLabelText('Workout'))
    .getAllByRole('button')
    .filter((row) => topOf(row) !== null);
  const spoken = rows.map((row) => row.props.accessibilityLabel);
  const seen = [...rows].sort((a, b) => topOf(a)! - topOf(b)!).map((row) => row.props.accessibilityLabel);
  expect(spoken).toEqual(seen);
  return seen;
}

export function topOf(element: Element): number | null {
  for (let each: Element | null = element; each; each = each.parent) {
    const transform = each.props.jestAnimatedStyle?.value.transform;
    if (transform) return transform[0].translateY;
    if (each.props.accessibilityLabel === 'Workout') return null;
  }
  return null;
}

/** Adds an Exercise from Today. The amounts are the names and contents of the fields. */
export async function add(exercise: string, amounts: Record<string, string>, trackingType?: string) {
  await tap('Add exercise');
  await tap(exercise);
  if (trackingType) await choose('radio', trackingType);
  for (const [field, text] of Object.entries(amounts)) await type(field, text);
  await tap('Save');
}
