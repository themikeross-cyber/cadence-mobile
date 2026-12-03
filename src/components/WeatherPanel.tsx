import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { apiFetch } from '../data/apiFetch';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

const DEFAULT_CITY = 'London';

type Phase = 'loading' | 'error' | 'data';

type Weather = {
  city: string;
  temperature: number;
  description: string;
};

export function WeatherPanel() {
  const { colors } = useTheme();
  const [cityInput, setCityInput] = useState(DEFAULT_CITY);
  const [cityQuery, setCityQuery] = useState(DEFAULT_CITY);
  const [phase, setPhase] = useState<Phase>('loading');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [errorMessage, setErrorMessage] = useState('Could not load weather.');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadWeather() {
      setPhase('loading');
      try {
        const response = await apiFetch(
          `/api/weather?city=${encodeURIComponent(cityQuery)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          let message = 'Could not load weather.';
          try {
            const body = (await response.json()) as { error?: unknown };
            if (typeof body.error === 'string' && body.error.trim()) {
              message = body.error;
            }
          } catch {
            // The status is enough when the body is not JSON.
          }
          throw new Error(message);
        }

        const body = (await response.json()) as {
          city?: unknown;
          temperature?: unknown;
          description?: unknown;
        };
        if (!active) {
          return;
        }
        if (
          typeof body.city !== 'string' ||
          typeof body.temperature !== 'number' ||
          typeof body.description !== 'string'
        ) {
          throw new Error('Could not load weather.');
        }
        setWeather({
          city: body.city,
          temperature: body.temperature,
          description: body.description,
        });
        setPhase('data');
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) {
          return;
        }
        setWeather(null);
        setErrorMessage(
          error instanceof Error && error.message ? error.message : 'Could not load weather.',
        );
        setPhase('error');
      }
    }

    void loadWeather();

    return () => {
      active = false;
      controller.abort();
    };
  }, [cityQuery]);

  function lookupCity() {
    const next = cityInput.trim();
    if (!next) {
      return;
    }
    setCityQuery(next);
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.muted }]}>Weather</Text>
      <View style={styles.lookup}>
        <TextInput
          value={cityInput}
          onChangeText={setCityInput}
          onSubmitEditing={lookupCity}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          placeholder="City"
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            {
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        />
        <Pressable
          onPress={lookupCity}
          style={[styles.button, { backgroundColor: colors.accent }]}>
          <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Look up</Text>
        </Pressable>
      </View>
      {phase === 'loading' ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.status, { color: colors.muted }]}>Loading weather...</Text>
        </View>
      ) : null}
      {phase === 'error' ? (
        <Text style={[styles.status, { color: colors.danger }]}>{errorMessage}</Text>
      ) : null}
      {phase === 'data' && weather ? (
        <View>
          <Text style={[styles.city, { color: colors.text }]}>{weather.city}</Text>
          <Text style={[styles.temperature, { color: colors.accent }]}>
            {Math.round(weather.temperature)}°C
          </Text>
          <Text style={[styles.description, { color: colors.muted }]}>{weather.description}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    marginBottom: space.lg,
    padding: space.md,
    gap: space.sm,
  },
  label: {
    fontSize: type.caption,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  lookup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: type.body,
  },
  button: {
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  buttonLabel: {
    fontSize: type.caption,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  status: {
    fontSize: type.caption,
    flexShrink: 1,
  },
  city: {
    fontSize: type.body,
    fontWeight: '700',
  },
  temperature: {
    fontSize: type.title,
    fontWeight: '700',
  },
  description: {
    fontSize: type.caption,
  },
});
