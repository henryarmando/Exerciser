import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Arc } from '../look/Arc';
import { FadingScroll } from '../look/FadingScroll';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';

/** What a Session's screen is made of, while it goes on and once it is over. */

/** Whether there is little room for everything, so that it has to be closer together. */
export const TightContext = createContext(false);

interface PageProps {
  /** Stays in reach while the rest scrolls. */
  footer: ReactNode;
  /** With more on it than usual, a screen needs to be taller to have room for it. */
  isFull?: boolean;
  children: ReactNode;
}

export function Page({ footer, isFull = false, children }: PageProps) {
  const { height: screenHeight } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { timer } = useColors();
  const isTight = isFull || screenHeight - top - bottom < 780;
  return (
    <TightContext.Provider value={isTight}>
      <FadingScroll
        ground={timer.ground}
        arrow={timer.text}
        contentContainerStyle={[styles.content, { paddingTop: top + (isTight ? 16 : 32) }]}
      >
        {children}
      </FadingScroll>
      <View style={[styles.footer, { gap: isTight ? 12 : 20, paddingBottom: bottom + (isTight ? 16 : 32) }]}>{footer}</View>
    </TightContext.Provider>
  );
}

export function Heading({ title, subtitle }: { title: string; subtitle: string }) {
  const { timer } = useColors();
  return (
    <View accessibilityLiveRegion="polite" style={styles.heading}>
      <Words
        accessibilityRole="header"
        size={title.length <= 16 ? 36 : title.length <= 32 ? 28 : 22}
        weight="bold"
        color={timer.text}
        maxFontSizeMultiplier={LARGE_ENOUGH}
        style={[styles.centered, styles.title]}
      >
        {title}
      </Words>
      <Words size={17} color={timer.text} maxFontSizeMultiplier={1.5} style={styles.centered}>
        {subtitle}
      </Words>
    </View>
  );
}

interface DialProps {
  left: number;
  secondsLeft: number | null;
  digits: string;
  /** The digits for a screen reader. */
  spoken: string;
  caption: string;
  /** A second line under the caption. */
  detail?: string | null;
  /** The digits or the caption change every second, which would be too much to announce. */
  isTiming?: boolean;
  /** Sits behind, around the middle of the arc. */
  decoration?: ReactNode;
}

export function Dial({ left, secondsLeft, digits, spoken, caption, detail, isTiming = false, decoration }: DialProps) {
  const isTight = useContext(TightContext);
  const scale = isTight ? 0.84 : 1;
  const size = digits.length <= 4 ? 104 : digits.length === 5 ? 84 : 62;
  const { timer } = useColors();
  return (
    <View style={[styles.dial, { marginTop: isTight ? 20 : 54 }]}>
      <View style={[styles.arcMiddle, { top: ARC_ENDS * scale, transform: [{ scale }] }]}>{decoration}</View>
      <Arc left={left} secondsLeft={secondsLeft} scale={scale} />
      <Words
        accessibilityLabel={spoken}
        accessibilityRole={isTiming ? 'timer' : undefined}
        size={size * scale}
        weight="bold"
        color={timer.text}
        maxFontSizeMultiplier={1}
        style={[
          styles.centered,
          styles.digits,
          { marginTop: -78 * scale, lineHeight: 114 * scale },
          isTiming && digits.includes(':') && styles.steady,
        ]}
      >
        {digits}
      </Words>
      <Words
        size={18}
        color={timer.text}
        accessibilityLiveRegion={isTiming && secondsLeft === null && caption !== 'Paused' ? 'none' : 'polite'}
        style={styles.centered}
      >
        {caption}
      </Words>
      {detail && (
        <Words size={20} weight="semiBold" color={timer.text} style={[styles.centered, styles.detail]}>
          {detail}
        </Words>
      )}
    </View>
  );
}

interface ButtonProps {
  label: string;
  /** For a screen reader, if the label is too short to be clear. */
  spoken?: string;
  onPress(): void;
}

export function MainButton({ label, onPress }: ButtonProps) {
  const { timer } = useColors();
  const isTight = useContext(TightContext);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.main, isTight && styles.tightMain, { backgroundColor: timer.mainButton, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={28} weight="bold" color={timer.mainButtonText} maxFontSizeMultiplier={1.1} style={styles.centered}>
        {label}
      </Words>
    </Pressable>
  );
}

export function SmallButton({ label, spoken, onPress }: ButtonProps) {
  const { timer } = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={onPress}
      style={({ pressed }) => [styles.small, { backgroundColor: timer.button, opacity: pressed ? 0.7 : 1 }]}
    >
      <Words size={18} weight="bold" color={timer.buttonText} maxFontSizeMultiplier={LARGE_ENOUGH} numberOfLines={1}>
        {label}
      </Words>
    </Pressable>
  );
}

/** Text that is large already grows less here, because the time left must stay in sight above the buttons. */
const LARGE_ENOUGH = 1.3;
const ARC_ENDS = 165; // How far from its top the arc's ends are

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 8 },
  centered: { textAlign: 'center' },
  heading: { gap: 2 },
  title: { letterSpacing: -1 },
  dial: { alignItems: 'center' },
  digits: { letterSpacing: -5 },
  steady: { fontVariant: ['tabular-nums'] }, // So they don't shift about as they count
  arcMiddle: { position: 'absolute', left: 0, right: 0 },
  detail: { marginTop: 6 },
  footer: { paddingHorizontal: 24, paddingTop: 12 },
  main: { minHeight: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  tightMain: { minHeight: 76, borderRadius: 38 },
  small: { flexGrow: 1, minWidth: 92, maxWidth: '100%', minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
