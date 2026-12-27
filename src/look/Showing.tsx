import { useIsFocused } from '@react-navigation/native';
import {
  createContext, useCallback, useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode,
} from 'react';

/** Whether a screen shows. It isn't a plain value, because that would draw a whole screen again just for hiding it. */
interface Showing {
  isShowing(): boolean;
  onChange(listener: () => void): () => void;
}

const ALWAYS: Showing = { isShowing: () => true, onChange: () => () => {} };

const ShowingContext = createContext(ALWAYS);

/** Goes around every screen, so that what is in it knows whether the user can see it. */
export function Screen({ children }: { children: ReactNode }) {
  const under = useContext(ShowingContext); // The tabs are all hidden while something covers them
  const isFocused = useIsFocused();
  const [showing] = useState(() => createShowing(isFocused && under.isShowing()));
  useLayoutEffect(() => {
    const follow = () => showing.set(isFocused && under.isShowing());
    follow();
    return under.onChange(follow);
  }, [showing, under, isFocused]);
  return <ShowingContext.Provider value={showing}>{children}</ShowingContext.Provider>;
}

function createShowing(first: boolean) {
  let isShowing = first;
  const listeners = new Set<() => void>();
  return {
    isShowing: () => isShowing,
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set(now: boolean) {
      if (now === isShowing) return;
      isShowing = now;
      listeners.forEach((listener) => listener());
    },
  };
}

export const useShowing = () => useContext(ShowingContext);

/**
 * Follows something that changes outside React, but only on a screen that shows. The app keeps every
 * tab ready behind the others, and drawing all of them on every change, unseen, would make each
 * change slow. A hidden screen catches up as it is shown again.
 */
export function useWhileShowing<Value>(onChange: (listener: () => void) => () => void, current: () => Value): Value {
  const showing = useShowing();
  const drawn = useRef<{ value: Value } | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => {
      const stops = [onChange(listener), showing.onChange(listener)];
      return () => stops.forEach((stop) => stop());
    },
    [onChange, showing],
  );
  const value = useSyncExternalStore(subscribe, () =>
    showing.isShowing() || !drawn.current ? current() : drawn.current.value,
  );
  drawn.current = { value };
  return value;
}
