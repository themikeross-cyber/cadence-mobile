import { router } from 'expo-router';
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

export default function ForgotPasswordScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setNotice(null);

    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const body = (await response.json().catch(() => null)) as {
        error?: unknown;
        message?: unknown;
      } | null;

      if (!response.ok) {
        setErrorMessage(
          typeof body?.error === 'string' && body.error.trim()
            ? body.error
            : 'Could not send the reset email.',
        );
        return;
      }

      setNotice(
        typeof body?.message === 'string' && body.message.trim()
          ? body.message
          : 'If that email is registered, a password reset message has been sent.',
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
          <Text style={[styles.title, { color: colors.text }]}>Forgot password</Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            Enter your email and we will send a reset link if an account exists.
          </Text>

          <Text style={[styles.label, { color: colors.muted }]}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={!submitting}
            placeholder="you@example.com"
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
            disabled={submitting}
            style={[
              styles.button,
              { backgroundColor: colors.accent, opacity: submitting ? 0.5 : 1 },
            ]}>
            <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>
              {submitting ? 'Sending...' : 'Send reset link'}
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
    marginBottom: space.sm,
  },
  body: {
    fontSize: type.body,
    lineHeight: 24,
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
