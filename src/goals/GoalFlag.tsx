import Svg, { Path } from 'react-native-svg';

import { coral, useColors } from '../look/theme';

/** Stands for a Goal: filled once it is reached. The words beside it, or for a screen reader, say the same. */
export function GoalFlag({ isReached, size }: { isReached: boolean; size: number }) {
  const { text, handle } = useColors();
  const color = isReached ? text : handle;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M6 4.5h12.5l-3.2 4.3 3.2 4.2H6z" fill={isReached ? coral : 'none'} />
      <Path d="M6 21V4.5" />
    </Svg>
  );
}
