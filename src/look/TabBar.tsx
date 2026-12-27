import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from './Icon';
import { useColors } from './theme';
import { Words } from './Words';

/** Reached from Today instead, because a sixth tab would leave the names too little room. */
const NOT_HERE = 'Settings';

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}
    >
      {state.routes.map((route, index) => {
        if (route.name === NOT_HERE) return null;
        const isSelected = index === state.index;
        const color = isSelected ? colors.selectedTabText : colors.text;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={route.name}
            accessibilityState={{ selected: isSelected }}
            onPress={() => navigation.navigate(route.name)}
            style={[styles.tab, isSelected && { backgroundColor: colors.selectedTab }]}
          >
            <Icon name={route.name.toLowerCase() as IconName} size={24} color={color} />
            <Words size={13} weight="semiBold" color={color} numberOfLines={1} maxFontSizeMultiplier={1}>
              {route.name}
            </Words>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 12 },
  // Its corners leave the longest name inside the shape, or its ends couldn't be read in dark mode
  tab: { flex: 1, maxWidth: 76, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
