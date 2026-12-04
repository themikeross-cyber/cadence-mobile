import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiFetch } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

type Profile = {
  name: string;
  email: string;
  address: string;
  interests: string;
};

export default function AccountScreen() {
  const { colors } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [interests, setInterests] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await apiFetch('/api/me');
      if (!response.ok) {
        setLoadError(await readError(response, 'Could not load your account.'));
        return;
      }
      const body = (await response.json()) as Partial<Profile>;
      const next = {
        name: typeof body.name === 'string' ? body.name : '',
        email: typeof body.email === 'string' ? body.email : '',
        address: typeof body.address === 'string' ? body.address : '',
        interests: typeof body.interests === 'string' ? body.interests : '',
      };
      setProfile(next);
      setName(next.name);
      setAddress(next.address);
      setInterests(next.interests);
    } catch {
      setLoadError('Could not reach the server.');
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function saveProfile() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setProfileError('Name is required');
      setProfileMessage(null);
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    setProfileMessage(null);
    try {
      const response = await apiFetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          address: address.trim(),
          interests: interests.trim(),
        }),
      });
      if (!response.ok) {
        setProfileError(await readError(response, 'Could not save your profile.'));
        return;
      }
      const body = (await response.json()) as Partial<Profile>;
      setName(typeof body.name === 'string' ? body.name : trimmedName);
      setAddress(typeof body.address === 'string' ? body.address : address.trim());
      setInterests(typeof body.interests === 'string' ? body.interests : interests.trim());
      setProfileMessage('Profile saved');
    } catch {
      setProfileError('Could not reach the server.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword() {
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      setPasswordMessage(null);
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      setPasswordMessage(null);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords don't match");
      setPasswordMessage(null);
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    setPasswordMessage(null);
    try {
      const response = await apiFetch('/api/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (!response.ok) {
        setPasswordError(await readError(response, 'Could not change your password.'));
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Password changed');
    } catch {
      setPasswordError('Could not reach the server.');
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: 'My Account',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!profile && !loadError ? (
          <View style={styles.status}>
            <ActivityIndicator color={colors.accent} />
            <Text style={[styles.note, { color: colors.muted }]}>Loading account...</Text>
          </View>
        ) : null}
        {loadError ? (
          <View style={styles.status}>
            <Text style={[styles.note, { color: colors.danger }]}>{loadError}</Text>
            <Pressable onPress={() => void loadProfile()}>
              <Text style={[styles.link, { color: colors.accent }]}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {profile ? (
          <View style={styles.form}>
            <Field
              label="Full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              placeholder="Your name"
            />
            <Text style={[styles.label, { color: colors.muted }]}>Email</Text>
            <Text style={[styles.email, { color: colors.text }]}>{profile.email}</Text>
            <Field
              label="Address"
              value={address}
              onChangeText={setAddress}
              autoCapitalize="words"
              placeholder="Optional"
            />
            <Field
              label="Interests"
              value={interests}
              onChangeText={setInterests}
              autoCapitalize="sentences"
              placeholder="Reading, running, cooking"
            />
            {profileError ? (
              <Text style={[styles.note, { color: colors.danger }]}>{profileError}</Text>
            ) : null}
            {profileMessage ? (
              <Text style={[styles.note, { color: colors.accent }]}>{profileMessage}</Text>
            ) : null}
            <Pressable
              onPress={() => void saveProfile()}
              disabled={savingProfile}
              style={[
                styles.save,
                { backgroundColor: colors.accent, opacity: savingProfile ? 0.5 : 1 },
              ]}>
              <Text style={[styles.saveLabel, { color: colors.onAccent }]}>
                {savingProfile ? 'Saving...' : 'Save profile'}
              </Text>
            </Pressable>

            <Text style={[styles.section, { color: colors.text }]}>Change password</Text>
            <Field
              label="Current password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Current password"
            />
            <Field
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="At least 8 characters"
            />
            <Field
              label="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Confirm new password"
            />
            {passwordError ? (
              <Text style={[styles.note, { color: colors.danger }]}>{passwordError}</Text>
            ) : null}
            {passwordMessage ? (
              <Text style={[styles.note, { color: colors.accent }]}>{passwordMessage}</Text>
            ) : null}
            <Pressable
              onPress={() => void savePassword()}
              disabled={savingPassword}
              style={[
                styles.save,
                { backgroundColor: colors.accent, opacity: savingPassword ? 0.5 : 1 },
              ]}>
              <Text style={[styles.saveLabel, { color: colors.onAccent }]}>
                {savingPassword ? 'Saving...' : 'Save'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  autoCapitalize = 'none',
  secureTextEntry = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  autoCapitalize?: 'none' | 'words' | 'sentences';
  secureTextEntry?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        secureTextEntry={secureTextEntry}
        placeholder={placeholder}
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
    </View>
  );
}

async function readError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string' && body.error.trim()) {
      return body.error.trim();
    }
  } catch {
    // The status is enough when the body is not JSON.
  }
  return `${response.status} ${fallback}`;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: space.lg,
    paddingBottom: space.xxl,
    gap: space.md,
  },
  status: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
  },
  form: {
    gap: space.sm,
  },
  field: {
    gap: space.xs,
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
  },
  email: {
    fontSize: type.body,
    marginBottom: space.sm,
  },
  section: {
    fontSize: type.body,
    fontWeight: '700',
    marginTop: space.lg,
  },
  note: {
    fontSize: type.caption,
    textAlign: 'center',
  },
  link: {
    fontSize: type.body,
    fontWeight: '700',
  },
  save: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: space.sm,
  },
  saveLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
