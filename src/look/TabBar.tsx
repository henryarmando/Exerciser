import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from './Icon';
import { useColors } from './theme';
import { Words } from './Words';

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.ground, paddingBottom: bottom + 14 }]}
    >
      {state.routes.map((route, index) => {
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
  bar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 12 },
  tab: { width: 70, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
