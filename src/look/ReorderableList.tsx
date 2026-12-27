import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  scrollTo,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useAppearance } from '../phone/PhoneContext';
import { ScrollingContext } from './scrolling';
import { useColors } from './theme';

export interface Row {
  key: string;
  /** Everything a screen reader says about the row. */
  label: string;
  /** What pressing it does, or how to move it, for a screen reader. */
  hint: string;
  /** Fixed, so that rows can be placed without first being measured. */
  height: number;
  content: ReactNode;
  /** `quiet` has a fainter handle. `none` can't be moved. */
  handle: 'plain' | 'quiet' | 'none';
  /** Without it, the row can only be moved. */
  onPress?(): void;
}

interface ReorderableListProps {
  /** Keep this and `ordersFor` the same objects until something changes: finding every place a row can go takes a while. */
  rows: Row[];
  /**
   * Every order of the row keys that moving one row can lead to, from first to last,
   * including the order now. While a row is dragged, the others show the nearest one.
   */
  ordersFor(key: string): string[][];
  /** `place` says which of those orders was chosen. */
  onReorder(key: string, place: number): void;
}

/** Where a row can go: the top of its place in each order, and which order is the one now. */
interface Places {
  orders: string[][];
  tops: number[];
  now: number;
}

const EDGE = 90; // How near the edge of the screen a dragged row starts to scroll it
const FASTEST = 0.7; // In points a millisecond

/**
 * Rows that can be dragged by their handle, or moved up and down with a screen reader.
 * It goes inside a TabScreen, which it scrolls when a row is dragged to an edge.
 */
export function ReorderableList({ rows, ordersFor, onReorder }: ReorderableListProps) {
  const [moving, setMoving] = useState<{ key: string; place: number } | null>(null);
  const places = useMemo(() => {
    const heights = heightsOf(rows);
    return new Map(rows.map((row) => [row.key, placesOf(row, rows, heights, ordersFor)]));
  }, [rows, ordersFor]);
  const height = rows.reduce((total, row) => total + row.height, 0);
  const order = (moving && places.get(moving.key)?.orders[moving.place]) ?? rows.map((row) => row.key);
  const tops = topsIn(order, rows);

  const drag = useDrag(
    height,
    useCallback((key: string, place: number) => setMoving({ key, place }), []),
  );
  const { setScrolling } = drag;

  // Always the latest, though the functions handed to the rows stay the same
  const latest = useRef({ places, onReorder });
  latest.current = { places, onReorder };
  const move = useCallback((key: string, place: number) => latest.current.onReorder(key, place), []);
  const drop = useCallback(
    (key: string, place: number) => {
      setScrolling(false);
      setMoving(null);
      if (place !== latest.current.places.get(key)?.now) move(key, place);
    },
    [setScrolling, move],
  );

  return (
    <View style={{ height }}>
      {/* Always in the saved order, which screen readers follow. Only their positions move while dragging. */}
      {rows.map((row) => (
        <MovableRow
          key={row.key}
          row={row}
          top={tops.get(row.key)!}
          places={places.get(row.key)!}
          isMoving={moving?.key === row.key}
          drag={drag}
          onDrop={drop}
          onReorder={move}
        />
      ))}
    </View>
  );
}

const heightsOf = (rows: Row[]) => new Map(rows.map((row) => [row.key, row.height]));

function topsIn(order: string[], rows: Row[]) {
  const heights = heightsOf(rows);
  let next = 0;
  return new Map(
    order.map((key) => {
      const top = next;
      next += heights.get(key)!;
      return [key, top];
    }),
  );
}

function placesOf(row: Row, rows: Row[], heights: Map<string, number>, ordersFor: (key: string) => string[][]): Places {
  if (row.handle === 'none') return { orders: [], tops: [], now: 0 };
  const orders = ordersFor(row.key);
  const index = rows.indexOf(row);
  return {
    orders,
    tops: orders.map((order) => {
      let top = 0;
      for (const key of order) {
        if (key === row.key) break;
        top += heights.get(key)!;
      }
      return top;
    }),
    now: orders.findIndex((order) => order[index] === row.key),
  };
}

type Drag = ReturnType<typeof useDrag>;

/** Follows the finger on the UI thread, so a busy app can't make the dragged row lag. */
function useDrag(listHeight: number, onPlaceChange: (key: string, place: number) => void) {
  const scroll = useContext(ScrollingContext);
  if (!scroll) throw new Error('ReorderableList must be inside a TabScreen');
  const { view: scrollView, offset: scrolled } = scroll;
  const draggedKey = useSharedValue<string | null>(null);
  const draggedTop = useSharedValue(0);
  const place = useSharedValue(0);
  const finger = useSharedValue(0);
  const start = useSharedValue({ top: 0, finger: 0, scrolled: 0, rowHeight: 0, tops: [0] });

  const follow = () => {
    'worklet';
    const key = draggedKey.get();
    if (key === null) return;
    const { top, finger: from, scrolled: before, rowHeight, tops } = start.get();
    const wanted = top + finger.get() - from + scrolled.get() - before;
    const now = Math.min(Math.max(wanted, 0), listHeight - rowHeight);
    draggedTop.set(now);

    let nearest = 0;
    for (let each = 1; each < tops.length; each++) {
      if (Math.abs(tops[each] - now) < Math.abs(tops[nearest] - now)) nearest = each;
    }
    if (nearest !== place.get()) {
      place.set(nearest);
      scheduleOnRN(onPlaceChange, key, nearest);
    }
  };

  const scrolling = useFrameCallback(({ timeSincePreviousFrame }) => {
    const visible = scroll.height.get();
    if (draggedKey.get() === null || visible === 0) return;
    const beyondTop = scroll.top + EDGE - finger.get();
    const beyondBottom = finger.get() - (scroll.top + visible - EDGE);
    const beyond = beyondBottom > 0 ? beyondBottom : -Math.max(beyondTop, 0);
    if (beyond !== 0) {
      const speed = FASTEST * Math.min(Math.max(beyond / EDGE, -1), 1);
      scrollTo(scrollView, 0, Math.max(0, scrolled.get() + speed * (timeSincePreviousFrame ?? 16)), false);
    }
    follow();
  }, false);

  const { setActive } = scrolling;
  // The same object until the list is another height, or every row would be drawn again each time
  return useMemo(() => ({
    draggedKey,
    draggedTop,
    place,
    setScrolling: setActive,
    begin(key: string, top: number, rowHeight: number, { tops, now }: Places, fingerY: number) {
      'worklet';
      start.set({ top, finger: fingerY, scrolled: scrolled.get(), rowHeight, tops });
      finger.set(fingerY);
      place.set(now);
      draggedTop.set(top);
      draggedKey.set(key);
      scheduleOnRN(onPlaceChange, key, now);
      scheduleOnRN(setActive, true);
    },
    moveTo(fingerY: number) {
      'worklet';
      finger.set(fingerY);
      follow();
    },
  }), [listHeight, onPlaceChange, setActive]);
}

interface MovableRowProps {
  row: Row;
  top: number;
  places: Places;
  isMoving: boolean;
  drag: Drag;
  onDrop(key: string, place: number): void;
  onReorder(key: string, place: number): void;
}

/** Only drawn again when something about it changes, so that dragging one row doesn't draw them all. */
const MovableRow = memo(function MovableRow({ row, top, places, isMoving, drag, onDrop, onReorder }: MovableRowProps) {
  const colors = useColors();
  const { reducedMotion } = useAppearance();
  const { key } = row;
  const { draggedKey, draggedTop } = drag;
  const position = useSharedValue(top);

  useEffect(() => {
    // The phone layer already decided, so Reanimated mustn't ask the phone itself.
    position.set(reducedMotion ? top : withTiming(top, { duration: 180, reduceMotion: ReduceMotion.Never }));
  }, [top, isMoving, reducedMotion, position]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: draggedKey.get() === key ? draggedTop.get() : position.get() }],
  }));

  const { now, orders } = places;
  const actions = [];
  if (now > 0) actions.push({ name: 'moveUp', label: 'Move up' });
  if (now < orders.length - 1) actions.push({ name: 'moveDown', label: 'Move down' });
  const move = ({ nativeEvent }: AccessibilityActionEvent) =>
    onReorder(key, now + (nativeEvent.actionName === 'moveUp' ? -1 : 1));

  return (
    <Animated.View
      style={[
        styles.row,
        { height: row.height },
        isMoving && [styles.lifted, { backgroundColor: colors.softGround }],
        style,
      ]}
    >
      <Pressable
        accessibilityRole={row.onPress && 'button'}
        accessibilityLabel={row.label}
        accessibilityHint={row.hint}
        accessibilityActions={actions}
        onAccessibilityAction={move}
        onPress={row.onPress}
        style={({ pressed }) => [styles.content, pressed && row.onPress && { opacity: 0.6 }]}
      >
        {row.content}
      </Pressable>
      {row.handle !== 'none' && (
        <Handle row={row} position={position} places={places} drag={drag} onDrop={onDrop} />
      )}
    </Animated.View>
  );
});

interface HandleProps {
  row: Row;
  position: SharedValue<number>;
  places: Places;
  drag: Drag;
  onDrop(key: string, place: number): void;
}

/** Screen readers skip it, because the row itself offers "Move up" and "Move down". */
const Handle = memo(function Handle({ row, position, places, drag, onDrop }: HandleProps) {
  const colors = useColors();
  const { key, height } = row;
  const { draggedKey, draggedTop, place, begin, moveTo } = drag;
  const gesture = usePanGesture({
    testID: `Drag ${row.label}`,
    minDistance: 1, // So the drag begins before the list would start to scroll
    onActivate: ({ absoluteY }) => {
      'worklet';
      if (draggedKey.get() === null) begin(key, position.get(), height, places, absoluteY);
    },
    onUpdate: ({ absoluteY }) => {
      'worklet';
      if (draggedKey.get() === key) moveTo(absoluteY);
    },
    onFinalize: () => {
      'worklet';
      if (draggedKey.get() !== key) return;
      position.set(draggedTop.get());
      draggedKey.set(null);
      scheduleOnRN(onDrop, key, place.get());
    },
  });
  const bar = [styles.bar, { backgroundColor: colors.handle }];
  return (
    <GestureDetector gesture={gesture}>
      <View
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.handle, row.handle === 'quiet' && { opacity: 0.88 }]}
      >
        <View style={bar} />
        <View style={bar} />
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  row: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', borderRadius: 33 },
  lifted: { zIndex: 1, boxShadow: '0 6px 18px rgba(28, 18, 16, 0.25)' },
  content: { flex: 1, justifyContent: 'center' },
  handle: { width: 48, alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 17, height: 2.5, borderRadius: 2 },
});
