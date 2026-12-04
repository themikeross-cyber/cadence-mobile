import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { API_URL } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

export default function SignupScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  async function submit() {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    const name = trimmedEmail.split('@')[0] || 'Cadence';

    try {
      const response = await fetch(`${API_URL}/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });

      if (response.status === 201) {
        setNotice('Account created');
        redirectTimer.current = setTimeout(() => {
          router.replace('/login');
        }, 1000);
        return;
      }

      if (response.status === 409) {
        setErrorMessage('An account with that email already exists.');
        return;
      }

      let message = 'Could not create the account.';
      try {
        const body = (await response.json()) as { error?: unknown };
        if (typeof body.error === 'string' && body.error.trim()) {
          message = body.error;
        }
      } catch {
        // The status is enough when the body is not JSON.
      }
      setErrorMessage(message);
    } catch {
      setErrorMessage('Could not reach the server.');
    } finally {
      if (!redirectTimer.current) {
        setSubmitting(false);
      }
    }
  }

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled">
          <CadenceBrand />
          <Text style={[styles.title, { color: colors.text }]}>Create account</Text>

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

          <Text style={[styles.label, { color: colors.muted }]}>Password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            autoCorrect={false}
            secureTextEntry
            textContentType="newPassword"
            editable={!submitting}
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

          {notice ? (
            <Text style={[styles.error, { color: colors.accent }]}>{notice}</Text>
          ) : null}
          {errorMessage ? (
            <Text style={[styles.error, { color: colors.danger }]}>{errorMessage}</Text>
          ) : null}

          <Pressable
            onPress={() => void submit()}
            disabled={submitting}
            style={[
              styles.button,
              { backgroundColor: colors.accent, opacity: submitting ? 0.5 : 1 },
            ]}>
            <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Create account</Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/login')} style={styles.switchLink}>
            <Text style={[styles.switchText, { color: colors.muted }]}>
              Already have an account?{' '}
              <Text style={[styles.switchAction, { color: colors.accent }]}>Sign in</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  error: {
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
  switchText: {
    fontSize: type.body,
    textAlign: 'center',
  },
  switchAction: {
    fontWeight: '700',
  },
});
