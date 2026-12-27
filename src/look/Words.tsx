import { Text, type TextProps } from 'react-native';

import { fonts, useColors } from './theme';

const MOST_GROWTH = 13;

/**
 * How many times larger the phone's text size can make text. Text that is hard to read at its own
 * size nearly doubles. A heading is large already, and would only push everything else away.
 */
export const largestScale = (size: number) => Math.min(2, 1 + MOST_GROWTH / size);

/** The size text is really drawn at. */
export const scaledSize = (size: number, fontScale: number) => size * Math.min(fontScale, largestScale(size));

/** About how many lines text takes up, rather one too many than one too few. */
export function linesOf(text: string, drawnSize: number, width: number) {
  return Math.ceil((text.length * drawnSize * WIDTH_OF_A_LETTER) / width);
}
/** The typeface's average, compared to its size, with some room for words that don't fit on a line. */
const WIDTH_OF_A_LETTER = 0.53;

interface WordsProps extends TextProps {
  size: number;
  weight?: keyof typeof fonts;
  color?: string;
}

/** Text in the app's typeface. */
export function Words({ size, weight = 'medium', color, style, maxFontSizeMultiplier = largestScale(size), ...props }: WordsProps) {
  const colors = useColors();
  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[{ fontFamily: fonts[weight], fontSize: size, color: color ?? colors.text }, style]}
      {...props}
    />
  );
}
