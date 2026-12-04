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

import { RequireAuth } from '../components/RequireAuth';
import { ScreenColumn } from '../components/ScreenColumn';
import { apiFetch } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

type Profile = {
  name: string;
  email: string;
  address: string;
  interests: string[];
};

export default function AccountScreen() {
  const { colors } = useTheme();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestDraft, setInterestDraft] = useState('');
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
      const email = typeof body.email === 'string' ? body.email : '';
      const next = {
        name: typeof body.name === 'string' ? body.name : '',
        email,
        address: typeof body.address === 'string' ? body.address : '',
        interests: interestsFromProfile(body.interests, email),
      };
      setProfile(next);
      setName(nameForField(next.name, email));
      setAddress(next.address);
      setInterests(next.interests);
      setInterestDraft('');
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
    const nextInterests = addInterestTag(interests, interestDraft, profile?.email ?? '');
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
          interests: nextInterests,
        }),
      });
      if (!response.ok) {
        setProfileError(await readError(response, 'Could not save your profile.'));
        return;
      }
      const body = (await response.json()) as Partial<Profile>;
      setName(typeof body.name === 'string' ? body.name : trimmedName);
      setAddress(typeof body.address === 'string' ? body.address : address.trim());
      setInterests(interestsFromProfile(body.interests, profile?.email ?? ''));
      setInterestDraft('');
      setProfileMessage('Profile saved');
    } catch {
      setProfileError('Could not reach the server.');
    } finally {
      setSavingProfile(false);
    }
  }

  function addTypedInterest() {
    const next = addInterestTag(interests, interestDraft, profile?.email ?? '');
    setInterests(next);
    setInterestDraft('');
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
    <RequireAuth>
    <ScreenColumn>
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
        <Text style={[styles.brand, { color: colors.muted }]}>Account</Text>
        <Text style={[styles.title, { color: colors.text }]}>My Account</Text>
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
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.muted }]}>Interests</Text>
              <View style={styles.interestEntry}>
                <TextInput
                  value={interestDraft}
                  onChangeText={setInterestDraft}
                  onSubmitEditing={addTypedInterest}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect={false}
                  importantForAutofill="no"
                  textContentType="none"
                  placeholder="Add an interest"
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.input,
                    styles.interestInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                />
                <Pressable
                  onPress={addTypedInterest}
                  style={[styles.addInterest, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.addInterestLabel, { color: colors.onAccent }]}>Add</Text>
                </Pressable>
              </View>
              {interests.length > 0 ? (
                <View style={styles.chips}>
                  {interests.map((tag) => (
                    <View
                      key={tag}
                      style={[
                        styles.chip,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}>
                      <Text style={[styles.chipLabel, { color: colors.text }]}>{tag}</Text>
                      <Pressable
                        onPress={() =>
                          setInterests((current) => current.filter((item) => item !== tag))
                        }
                        hitSlop={8}>
                        <Text style={[styles.chipRemove, { color: colors.muted }]}>×</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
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
    </ScreenColumn>
    </RequireAuth>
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

function nameForField(name: string, email: string) {
  const trimmed = name.trim();
  const localPart = email.split('@')[0]?.trim() ?? '';
  const copiedFromEmail =
    trimmed.toLowerCase() === email.trim().toLowerCase() ||
    (localPart !== '' && trimmed.toLowerCase() === localPart.toLowerCase());
  return copiedFromEmail ? '' : trimmed;
}

function interestsFromProfile(value: unknown, email: string) {
  const source = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  return source.reduce<string[]>((tags, item) => addInterestTag(tags, item, email), []);
}

function addInterestTag(tags: string[], value: unknown, email: string) {
  if (typeof value !== 'string') {
    return tags;
  }
  const tag = value.trim();
  if (!tag || tag.toLowerCase() === email.trim().toLowerCase()) {
    return tags;
  }
  if (tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
    return tags;
  }
  return [...tags, tag];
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
  brand: {
    fontSize: type.caption,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: space.sm,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
    marginBottom: space.sm,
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
  interestEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  interestInput: {
    flex: 1,
  },
  addInterest: {
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  addInterestLabel: {
    fontSize: type.caption,
    fontWeight: '700',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingVertical: space.xs,
    paddingLeft: space.sm,
    paddingRight: space.xs,
  },
  chipLabel: {
    fontSize: type.caption,
    fontWeight: '600',
  },
  chipRemove: {
    fontSize: type.body,
    fontWeight: '700',
    paddingHorizontal: space.xs,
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
