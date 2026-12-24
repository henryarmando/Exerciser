import { Text, type TextProps } from 'react-native';

import { fonts, useColors } from './theme';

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
      maxFontSizeMultiplier={1.4}
      style={[{ fontFamily: fonts[weight], fontSize: size, color: color ?? colors.text }, style]}
      {...props}
    />
  );
}
