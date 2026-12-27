import type { ReactNode } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

import { coral, ink, useColors } from '../look/theme';
import type { DayState } from './dayState';

/** Each state has a shape of its own, so nobody needs to see the colours. A day with nothing has none. */
export function DayMark({ state, size }: { state: DayState; size: number }) {
  const { handle, text } = useColors();
  const line = { strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  const ring = <Circle cx="12" cy="12" r="9.5" stroke={handle} {...line} />;
  const marks: Record<DayState, ReactNode> = {
    planned: ring,
    inProgress: (
      <>
        {ring}
        <Path d="M10 8.4l5.4 3.6-5.4 3.6z" fill={text} />
      </>
    ),
    completed: (
      <>
        <Circle cx="12" cy="12" r="11" fill={coral} />
        <Path d="M7.4 12.4l3.2 3.2 6-6.6" stroke={ink} {...line} />
      </>
    ),
    endedEarly: (
      <>
        <Path d="M12 2.5a9.5 9.5 0 0 0 0 19z" fill={coral} />
        <Circle cx="12" cy="12" r="9.5" stroke={text} {...line} />
      </>
    ),
    nothingFinished: (
      <>
        {ring}
        <Path d="M8.5 12h7" stroke={text} {...line} />
      </>
    ),
    missed: <Path d="M7 7l10 10M17 7L7 17" stroke={handle} {...line} strokeWidth={2.8} />,
    nothing: null,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {marks[state]}
    </Svg>
  );
}
