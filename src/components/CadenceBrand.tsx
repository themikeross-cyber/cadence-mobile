import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';

export function CadenceBrand() {
  const { colors } = useTheme();

  return (
    <View style={styles.wrap}>
      <View style={[styles.badge, { backgroundColor: colors.accent }]}>
        <View style={styles.bars}>
          <View style={[styles.bar, styles.short, { backgroundColor: colors.onAccent }]} />
          <View style={[styles.bar, styles.mid, { backgroundColor: colors.onAccent }]} />
          <View style={[styles.bar, styles.tall, { backgroundColor: colors.onAccent }]} />
        </View>
      </View>
      <Text style={[styles.name, { color: colors.text }]}>Cadence</Text>
      <Text style={[styles.slogan, { color: colors.muted }]}>the week, in step.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    marginBottom: space.xl,
  },
  badge: {
    width: 88,
    height: 88,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  bars: {
    width: 42,
    height: 36,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  bar: {
    width: 8,
    borderRadius: 4,
  },
  short: {
    height: 14,
  },
  mid: {
    height: 24,
  },
  tall: {
    height: 36,
  },
  name: {
    fontSize: 32,
    fontWeight: '700',
  },
  slogan: {
    marginTop: space.xs,
    fontSize: type.body,
  },
});
