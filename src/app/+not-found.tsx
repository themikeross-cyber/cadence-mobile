import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

export default function NotFoundScreen() {
  const { colors } = useTheme();

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: 'Not found',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
      <View style={styles.missing}>
        <Text style={[styles.title, { color: colors.text }]}>Page not found</Text>
        <Text style={[styles.body, { color: colors.muted }]}>That page doesn't exist.</Text>
        <Pressable
          onPress={() => router.replace('/today')}
          style={[styles.primary, { backgroundColor: colors.accent }]}>
          <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>Go to Today</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: space.lg,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
  },
  body: {
    fontSize: type.body,
    lineHeight: 24,
    textAlign: 'center',
  },
  primary: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: space.sm,
    paddingHorizontal: space.lg,
  },
  primaryLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
