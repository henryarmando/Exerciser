import { useIsFocused } from '@react-navigation/native';
import { createContext, useContext, useRef, useSyncExternalStore, type ReactNode } from 'react';

const ShowingContext = createContext(true);

/** Goes around every screen, so that what is in it knows whether the user can see it. */
export function Screen({ children }: { children: ReactNode }) {
  const isOverShown = useContext(ShowingContext); // The tabs are all hidden while something covers them
  const isFocused = useIsFocused();
  return <ShowingContext.Provider value={isOverShown && isFocused}>{children}</ShowingContext.Provider>;
}

export const useIsShowing = () => useContext(ShowingContext);

/**
 * Follows something that changes outside React, but only on a screen that shows. The app keeps every
 * tab ready behind the others, and drawing all of them on every change, unseen, would make each
 * change slow. A hidden screen catches up as it is shown again.
 */
export function useWhileShowing<Value>(onChange: (listener: () => void) => () => void, current: () => Value): Value {
  const isShowing = useIsShowing();
  const lastSeen = useRef<{ value: Value } | null>(null);
  const value = useSyncExternalStore(onChange, () =>
    isShowing || !lastSeen.current ? current() : lastSeen.current.value,
  );
  lastSeen.current = { value };
  return value;
}
