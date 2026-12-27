import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const drawings = {
  calendar: (
    <>
      <Rect x="4" y="5" width="16" height="15" rx="4" />
      <Path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  exercises: <Path d="M7 7v10M17 7v10M3.5 9.5v5M20.5 9.5v5M7 12h10" />,
  today: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M10 8.7l5.2 3.3-5.2 3.3z" />
    </>
  ),
  goals: (
    <>
      <Path d="M6 4.5h12.5l-3.2 4.3 3.2 4.2H6" />
      <Path d="M6 21V4.5" />
    </>
  ),
  reports: <Path d="M5 19v-6M12 19V5M19 19v-9" />,
  previous: <Path d="M14.5 6l-6 6 6 6" />,
  down: <Path d="M5 9l7 7 7-7" />,
  next: <Path d="M9.5 6l6 6-6 6" />,
  repeat: <Path d="M5 11a7 7 0 0 1 12-4l2.5 2.5M19.5 4.5v5h-5M19 13a7 7 0 0 1-12 4l-2.5-2.5M4.5 19.5v-5h5" />,
  /** How something compares with before */
  more: <Path d="M12 20V4M5.5 10.5L12 4l6.5 6.5" />,
  same: <Path d="M5 9.5h14M5 14.5h14" />,
  less: <Path d="M12 4v16M5.5 13.5L12 20l6.5-6.5" />,
  settings: (
    <>
      <Path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
      <Circle cx="15" cy="8" r="2" />
      <Circle cx="9" cy="16" r="2" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof drawings;

export function Icon({ name, size, color }: { name: IconName; size: number; color: string }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
    >
      {drawings[name]}
    </Svg>
  );
}
