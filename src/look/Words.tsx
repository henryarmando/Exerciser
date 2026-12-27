import { Text, type TextProps } from 'react-native';

import { fonts, useColors } from './theme';

/** How far the app's text grows with the phone's text size. */
export const LARGEST_TEXT = 1.4;

interface WordsProps extends TextProps {
  size: number;
  weight?: keyof typeof fonts;
  color?: string;
}

/** Text in the app's typeface. */
export function Words({ size, weight = 'medium', color, style, ...props }: WordsProps) {
  const colors = useColors();
  return (
    <Text
      maxFontSizeMultiplier={LARGEST_TEXT}
      style={[{ fontFamily: fonts[weight], fontSize: size, color: color ?? colors.text }, style]}
      {...props}
    />
  );
}
