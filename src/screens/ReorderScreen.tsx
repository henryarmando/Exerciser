import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { memo, useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { restInWords } from '../amounts/amounts';
import { useAmounts } from '../amounts/useAmounts';
import type { Screens } from '../App';
import { Button } from '../look/Button';
import { ReorderableList, type Row } from '../look/ReorderableList';
import { TabScreen } from '../look/TabScreen';
import { useColors } from '../look/theme';
import { Words } from '../look/Words';
import { ordersFor } from '../plan/workout';
import { reorderable, type SessionItem } from '../session/session';
import { useSession } from '../session/SessionContext';
import { useNowInWords } from '../session/useNowInWords';
import { ExerciseContent, GapContent, keysOf, useRowSizes } from './WorkoutRows';

/** Changes the order of what is left of a Session, which goes on meanwhile. The plan stays as it is. */
export function ReorderScreen({ navigation }: NativeStackScreenProps<Screens, 'Reorder'>) {
  const { session, reorder } = useSession();
  const { bottom } = useSafeAreaInsets();
  const colors = useColors();
  const nowInWords = useNowInWords();
  const items = useMemo(() => (session ? reorderable(session) : []), [session]);

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}>
      <TabScreen
        title="What's left"
        subtitle={nowInWords}
        footer={<Button label="Done" kind="main" onPress={navigation.goBack} />}
      >
        {items.length > 1 ? (
          // A new list whenever the Session moves on, so nobody drags a row that is gone
          <RemainingItems key={items.length} items={items} onReorder={reorder} />
        ) : (
          <Words size={18} style={styles.nothing}>
            There is nothing left to put in another order.
          </Words>
        )}
      </TabScreen>
    </View>
  );
}

interface RemainingItemsProps {
  items: SessionItem[];
  onReorder(ids: number[]): void;
}

/** Only drawn again when the order changes, not every second. */
const RemainingItems = memo(function RemainingItems({ items, onReorder }: RemainingItemsProps) {
  const { targetInWords } = useAmounts();
  const sizes = useRowSizes();

  const rows = useMemo(() => keysOf(items).map((key, index, keys): Row => {
    const item = items.find(({ id }) => String(id) === key);
    if (item?.kind === 'exercise') {
      return {
        key,
        label: `${item.name}, ${targetInWords(item.target)}`,
        hint: 'Drag its handle to move it',
        height: sizes.exercise(item.name),
        handle: 'plain',
        content: <ExerciseContent exercise={item} target={item.target} />,
      };
    }
    const before = items.find(({ id }) => String(id) === keys[index - 1]);
    const after = before?.kind === 'exercise' ? `after ${before.name}` : '';
    return item
      ? {
          key,
          label: `${restInWords(item.seconds)}, ${after}`,
          hint: 'Drag its handle to move it',
          height: sizes.gap(restInWords(item.seconds)),
          handle: 'quiet',
          content: <GapContent text={restInWords(item.seconds)} hasRest />,
        }
      : {
          key,
          label: `No rest ${after}`,
          hint: '',
          height: sizes.gap('No rest'),
          handle: 'none',
          content: <GapContent text="No rest" />,
        };
  }), [items, sizes, targetInWords]);

  return (
    <View accessibilityLabel="Workout">
      <ReorderableList
        rows={rows}
        ordersFor={useCallback((key: string) => ordersFor(items, Number(key)).map(keysOf), [items])}
        onReorder={(key, place) => onReorder(ordersFor(items, Number(key))[place].map(({ id }) => id))}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  nothing: { marginTop: 10, lineHeight: 25 },
});
