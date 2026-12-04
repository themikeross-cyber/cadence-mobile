import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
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

export default function ResetPasswordScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = readToken(params.token);
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(
    token ? null : 'Reset token is required',
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (submitting || !token) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_URL}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const body = (await response.json().catch(() => null)) as {
        error?: unknown;
        message?: unknown;
      } | null;

      if (!response.ok) {
        setErrorMessage(
          typeof body?.error === 'string' && body.error.trim()
            ? body.error
            : 'Could not reset the password.',
        );
        return;
      }

      setNotice(
        typeof body?.message === 'string' && body.message.trim() ? body.message : 'Password reset',
      );
    } catch {
      setErrorMessage('Could not reach the server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScreenColumn maxWidth={420}>
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <CadenceBrand />
          <Text style={[styles.title, { color: colors.text }]}>Reset password</Text>

          <Text style={[styles.label, { color: colors.muted }]}>New password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            secureTextEntry
            textContentType="newPassword"
            editable={!submitting && !notice}
            placeholder="At least 8 characters"
            placeholderTextColor={colors.muted}
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          />

          {notice ? <Text style={[styles.note, { color: colors.accent }]}>{notice}</Text> : null}
          {errorMessage ? (
            <Text style={[styles.note, { color: colors.danger }]}>{errorMessage}</Text>
          ) : null}

          <Pressable
            onPress={() => void submit()}
            disabled={submitting || !token || Boolean(notice)}
            style={[
              styles.button,
              {
                backgroundColor: colors.accent,
                opacity: submitting || !token || notice ? 0.5 : 1,
              },
            ]}>
            <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>
              {submitting ? 'Saving...' : 'Reset password'}
            </Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/login')} style={styles.switchLink}>
            <Text style={[styles.switchAction, { color: colors.accent }]}>Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </ScreenColumn>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  form: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.xl,
    gap: space.sm,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
    marginBottom: space.md,
  },
  label: {
    fontSize: type.caption,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontSize: type.body,
    marginBottom: space.sm,
  },
  note: {
    fontSize: type.caption,
    marginBottom: space.sm,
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
  switchLink: {
    alignItems: 'center',
    marginTop: space.md,
    paddingVertical: space.sm,
  },
  switchAction: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
