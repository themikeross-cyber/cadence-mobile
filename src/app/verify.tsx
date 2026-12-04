import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CadenceBrand } from '../components/CadenceBrand';
import { ScreenColumn } from '../components/ScreenColumn';
import { API_URL } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

function readToken(value: string | string[] | undefined) {
  const token = Array.isArray(value) ? value[0] : value;
  return typeof token === 'string' ? token.trim() : '';
}

export default function VerifyScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = readToken(params.token);
  const [phase, setPhase] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Checking your verification link...');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function verify() {
      if (!token) {
        setPhase('error');
        setMessage('Verification token is required');
        return;
      }

      setPhase('loading');
      setMessage('Checking your verification link...');
      try {
        const response = await fetch(
          `${API_URL}/verify?token=${encodeURIComponent(token)}`,
          { signal: controller.signal },
        );
        const body = (await response.json().catch(() => null)) as {
          error?: unknown;
          message?: unknown;
        } | null;
        if (!active) {
          return;
        }
        if (!response.ok) {
          setPhase('error');
          setMessage(
            typeof body?.error === 'string' && body.error.trim()
              ? body.error
              : 'Could not verify your email.',
          );
          return;
        }
        setPhase('success');
        setMessage(
          typeof body?.message === 'string' && body.message.trim()
            ? body.message
            : 'Email verified',
        );
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) {
          return;
        }
        setPhase('error');
        setMessage('Could not reach the server.');
      }
    }

    void verify();

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  return (
    <ScreenColumn maxWidth={420}>
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        <CadenceBrand />
        <Text style={[styles.title, { color: colors.text }]}>Verify email</Text>
        {phase === 'loading' ? <ActivityIndicator color={colors.accent} /> : null}
        <Text
          style={[
            styles.message,
            { color: phase === 'error' ? colors.danger : phase === 'success' ? colors.accent : colors.muted },
          ]}>
          {message}
        </Text>
        {phase !== 'loading' ? (
          <Pressable
            onPress={() => router.replace('/login')}
            style={[styles.button, { backgroundColor: colors.accent }]}>
            <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Sign in</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
    </ScreenColumn>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
    gap: space.md,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
  },
  message: {
    fontSize: type.body,
    lineHeight: 24,
  },
  button: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: space.sm,
  },
  buttonLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
