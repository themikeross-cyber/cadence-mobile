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
import {
  ensureDeviceCoordinates,
  loadWeatherPlace,
  saveWeatherPlace,
} from '../data/weatherPlace';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

type Phase = 'loading' | 'error' | 'data' | 'idle';

type Weather = {
  city: string;
  temperature: number;
  description: string;
};

type WeatherTarget =
  | { kind: 'coords'; latitude: number; longitude: number }
  | { kind: 'city'; city: string }
  | null;

export function WeatherPanel() {
  const { colors } = useTheme();
  const [cityInput, setCityInput] = useState('');
  const [target, setTarget] = useState<WeatherTarget>(null);
  const [phase, setPhase] = useState<Phase>('loading');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [errorMessage, setErrorMessage] = useState('Could not load weather.');
  const [statusMessage, setStatusMessage] = useState('Allow location to see the weather near you.');

  useEffect(() => {
    let active = true;

    async function choosePlace() {
      try {
        const saved = await loadWeatherPlace();
        if (!active) {
          return;
        }
        if (saved?.source === 'city') {
          setCityInput(saved.city);
          setTarget({ kind: 'city', city: saved.city });
          return;
        }
        if (saved?.source === 'manual') {
          setPhase('idle');
          return;
        }
        const ask = saved?.source !== 'device';
        if (ask) {
          setStatusMessage('Allow location to see the weather near you.');
        }
        const located = await ensureDeviceCoordinates(ask);
        if (!active) {
          return;
        }
        if (located.status !== 'granted') {
          if (located.status === 'denied') {
            await saveWeatherPlace({ source: 'manual' });
          }
          setErrorMessage('Location is off. Search for a city instead.');
          setPhase(located.status === 'denied' ? 'idle' : 'error');
          return;
        }
        await saveWeatherPlace({ source: 'device' });
        if (!active) {
          return;
        }
        setTarget({ kind: 'coords', ...located.coordinates });
      } catch {
        if (!active) {
          return;
        }
        setPhase('idle');
      }
    }

    void choosePlace();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!target) {
      return;
    }
    const place = target;
    const controller = new AbortController();
    let active = true;

    async function loadWeather() {
      setPhase('loading');
      setStatusMessage(
        place.kind === 'coords' ? 'Finding weather near you...' : 'Loading weather...',
      );
      try {
        const response = await apiFetch(weatherPath(place), { signal: controller.signal });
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
        if (place.kind === 'coords') {
          setCityInput(body.city);
        }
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
  }, [target]);

  async function lookupCity() {
    const next = cityInput.trim();
    if (!next) {
      return;
    }
    await saveWeatherPlace({ source: 'city', city: next });
    setTarget({ kind: 'city', city: next });
  }

  async function useMyLocation() {
    setPhase('loading');
    setStatusMessage('Allow location to see the weather near you.');
    const located = await ensureDeviceCoordinates(true);
    if (located.status !== 'granted') {
      setErrorMessage('Location is off. Search for a city instead.');
      setPhase(weather ? 'data' : 'error');
      return;
    }
    await saveWeatherPlace({ source: 'device' });
    setTarget({ kind: 'coords', ...located.coordinates });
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
          onPress={() => {
            void lookupCity();
          }}
          style={[styles.button, { backgroundColor: colors.accent }]}>
          <Text style={[styles.buttonLabel, { color: colors.onAccent }]}>Look up</Text>
        </Pressable>
      </View>
      <Pressable
        onPress={() => {
          void useMyLocation();
        }}
        style={styles.location}>
        <Text style={[styles.locationLabel, { color: colors.accent }]}>Use my location</Text>
      </Pressable>
      {phase === 'loading' ? (
        <View style={styles.row}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.status, { color: colors.muted }]}>{statusMessage}</Text>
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

function weatherPath(target: Exclude<WeatherTarget, null>) {
  if (target.kind === 'city') {
    return `/api/weather?city=${encodeURIComponent(target.city)}`;
  }
  return `/api/weather?lat=${encodeURIComponent(String(target.latitude))}&lon=${encodeURIComponent(String(target.longitude))}`;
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
  location: {
    alignSelf: 'flex-start',
  },
  locationLabel: {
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
