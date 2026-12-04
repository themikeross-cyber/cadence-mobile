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
  loadLastCity,
  loadRecentCoordinates,
  requestCurrentCoordinates,
  saveLastCity,
  saveRecentCoordinates,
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
  | { kind: 'city'; city: string; typed?: boolean }
  | null;

const WEATHER_LOAD_ERROR = 'Could not load weather.';
const CITY_LOOKUP_ERROR = "Couldn't find weather for that city. Check the spelling.";

export function WeatherPanel() {
  const { colors } = useTheme();
  const [cityInput, setCityInput] = useState('');
  const [target, setTarget] = useState<WeatherTarget>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [errorMessage, setErrorMessage] = useState(WEATHER_LOAD_ERROR);
  const [statusMessage, setStatusMessage] = useState('Loading weather...');
  const [weatherAttempt, setWeatherAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function chooseSavedPlace() {
      try {
        const cached = await loadRecentCoordinates();
        if (!active) {
          return;
        }
        if (cached) {
          setTarget({ kind: 'coords', ...cached });
          return;
        }
        const city = await loadLastCity();
        if (!active) {
          return;
        }
        if (city) {
          setCityInput(city);
          setTarget({ kind: 'city', city });
        }
      } catch {
        if (!active) {
          return;
        }
        setPhase('idle');
      }
    }

    void chooseSavedPlace();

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
          throw new Error(
            place.kind === 'city' && place.typed ? CITY_LOOKUP_ERROR : WEATHER_LOAD_ERROR,
          );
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
          throw new Error(WEATHER_LOAD_ERROR);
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
          error instanceof Error && error.message === CITY_LOOKUP_ERROR
            ? CITY_LOOKUP_ERROR
            : WEATHER_LOAD_ERROR,
        );
        setPhase('error');
      }
    }

    void loadWeather();

    return () => {
      active = false;
      controller.abort();
    };
  }, [target, weatherAttempt]);

  async function lookupCity() {
    const next = cityInput.trim();
    if (!next) {
      return;
    }
    await saveLastCity(next);
    setTarget({ kind: 'city', city: next, typed: true });
  }

  async function useMyLocation() {
    setPhase('loading');
    setStatusMessage('Finding your location...');
    const coordinates = await requestCurrentCoordinates();
    if (!coordinates) {
      const city = await loadLastCity();
      if (!city) {
        setErrorMessage('Location is off. Enter a city to see the weather.');
        setPhase('error');
        return;
      }
      setCityInput(city);
      setErrorMessage('Location is off. Showing a saved city instead.');
      setTarget({ kind: 'city', city });
      return;
    }
    await saveRecentCoordinates(coordinates);
    setTarget({ kind: 'coords', ...coordinates });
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
        <View style={styles.errorBlock}>
          <Text style={[styles.status, { color: colors.danger }]}>{errorMessage}</Text>
          {errorMessage === WEATHER_LOAD_ERROR ? (
            <Pressable
              onPress={() => setWeatherAttempt((attempt) => attempt + 1)}
              style={({ pressed }) => [
                styles.retry,
                { backgroundColor: colors.accent, opacity: pressed ? 0.86 : 1 },
              ]}>
              <Text style={[styles.retryLabel, { color: colors.onAccent }]}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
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
  errorBlock: {
    gap: space.sm,
  },
  retry: {
    alignSelf: 'flex-start',
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  retryLabel: {
    fontSize: type.caption,
    fontWeight: '700',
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
