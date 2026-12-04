import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

export function ScreenColumn({
  children,
  maxWidth = 720,
}: {
  children: ReactNode;
  maxWidth?: number;
}) {
  return <View style={[styles.column, { maxWidth }]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    alignSelf: 'center',
    flex: 1,
  },
});
