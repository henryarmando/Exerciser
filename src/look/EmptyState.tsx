import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { ink, useColors } from './theme';
import { Words } from './Words';

interface EmptyStateProps {
  icon: IconName;
  tint: string;
  title: string;
  message: string;
}

export function EmptyState({ icon, tint, title, message }: EmptyStateProps) {
  const colors = useColors();
  return (
    <View style={styles.center}>
      <View style={[styles.circle, { backgroundColor: tint }]}>
        <Icon name={icon} size={60} color={ink} />
      </View>
      <Words size={24} weight="bold" style={styles.title}>
        {title}
      </Words>
      <Words size={17} color={colors.quietText} style={styles.message}>
        {message}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  circle: { width: 132, height: 132, borderRadius: 66, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 24, letterSpacing: -0.4, textAlign: 'center' },
  message: { marginTop: 8, maxWidth: 300, lineHeight: 24, textAlign: 'center' },
});
