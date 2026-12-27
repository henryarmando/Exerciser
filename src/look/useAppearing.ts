import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';
import { ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { useAppearance } from '../phone/PhoneContext';

/** Goes from 0 to 1 whenever the screen it is on opens. It stays at 1 if the phone asks for reduced motion. */
export function useAppearing(milliseconds: number): SharedValue<number> {
  const { reducedMotion } = useAppearance();
  const isFocused = useIsFocused();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) progress.set(1);
    // The phone layer already decided, so Reanimated mustn't ask the phone itself.
    else if (isFocused) progress.set(withTiming(1, { duration: milliseconds, reduceMotion: ReduceMotion.Never }));
    else progress.set(0);
  }, [isFocused, reducedMotion, milliseconds, progress]);

  return progress;
}
