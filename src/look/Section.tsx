import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Words } from './Words';

/** One subject on a screen that holds several, such as Settings, under its own heading. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Words accessibilityRole="header" size={24} weight="bold" style={styles.title}>
        {title}
      </Words>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 32 },
  title: { letterSpacing: -0.5, marginLeft: 4 },
});
