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
import { saveAuthToken } from '../data/authToken';
import { API_URL, apiFetch } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

export default function LoginScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (submitting) {
      return;
    }
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (response.status === 401) {
        setErrorMessage('Invalid email or password');
        return;
      }

      if (!response.ok) {
        let message = 'Could not sign in.';
        try {
          const body = (await response.json()) as { error?: unknown };
          if (typeof body.error === 'string' && body.error.trim()) {
            message = body.error;
          }
        } catch {
          // The status is enough when the body is not JSON.
        }
        setErrorMessage(message);
        return;
      }

      const body = (await response.json()) as { token?: unknown };
      if (typeof body.token !== 'string' || !body.token) {
        setErrorMessage('Could not sign in.');
        return;
      }

      await saveAuthToken(body.token);
      await apiFetch('/tasks');
      router.replace('/today');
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
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled">
        <CadenceBrand />
        <Text style={[styles.title, { color: colors.text }]}>Sign in</Text>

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
          autoComplete="password"
          autoCorrect={false}
          secureTextEntry
          textContentType="password"
          editable={!submitting}
          placeholder="Password"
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
          <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Sign in</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/forgot-password')} style={styles.switchLink}>
          <Text style={[styles.switchAction, { color: colors.accent }]}>Forgot password?</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/signup')}
          style={styles.switchLink}>
          <Text style={[styles.switchText, { color: colors.muted }]}>
            New here? <Text style={[styles.switchAction, { color: colors.accent }]}>Sign up</Text>
          </Text>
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
  },
  switchAction: {
    fontWeight: '700',
  },
});
