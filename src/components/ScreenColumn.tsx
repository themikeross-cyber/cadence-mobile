import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { space } from '../theme/tokens';

export function ScreenColumn({
  children,
  maxWidth = 1400,
}: {
  children: ReactNode;
  maxWidth?: number;
}) {
  const { width } = useWindowDimensions();
  const desktopWeb = Platform.OS === 'web' && width >= 768 && maxWidth > 420;

  return (
    <View style={[styles.column, { maxWidth }, desktopWeb ? styles.desktopWeb : null]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    alignSelf: 'center',
    flex: 1,
  },
  desktopWeb: {
    paddingHorizontal: space.xl,
  },
});
