import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const CITY_KEY = 'cadence-weather-city';
const COORDS_KEY = 'cadence-weather-coords';
const LEGACY_PLACE_KEY = 'cadence-weather-place';
const COORD_TTL_MS = 30 * 60 * 1000;

export const DEFAULT_CITY = 'London';

export type Coordinates = {
  latitude: number;
  longitude: number;
};

type CachedCoordinates = Coordinates & {
  savedAt: number;
};

export async function loadLastCity(): Promise<string | null> {
  const saved = await AsyncStorage.getItem(CITY_KEY);
  const city = normalizeCity(saved);
  if (city) {
    return city;
  }
  const legacy = await AsyncStorage.getItem(LEGACY_PLACE_KEY);
  if (!legacy) {
    return null;
  }
  try {
    const parsed = JSON.parse(legacy) as { source?: unknown; city?: unknown };
    if (parsed.source === 'city') {
      return normalizeCity(typeof parsed.city === 'string' ? parsed.city : null);
    }
  } catch {
    // Ignore a damaged older value.
  }
  return null;
}

export async function saveLastCity(city: string) {
  const next = city.trim();
  if (!next) {
    return;
  }
  await AsyncStorage.setItem(CITY_KEY, next);
}

export async function loadRecentCoordinates(): Promise<Coordinates | null> {
  const raw = await AsyncStorage.getItem(COORDS_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CachedCoordinates>;
    if (
      typeof parsed.latitude !== 'number' ||
      typeof parsed.longitude !== 'number' ||
      typeof parsed.savedAt !== 'number' ||
      Date.now() - parsed.savedAt > COORD_TTL_MS
    ) {
      return null;
    }
    return { latitude: parsed.latitude, longitude: parsed.longitude };
  } catch {
    return null;
  }
}

export async function saveRecentCoordinates(coordinates: Coordinates) {
  const cached: CachedCoordinates = { ...coordinates, savedAt: Date.now() };
  await AsyncStorage.setItem(COORDS_KEY, JSON.stringify(cached));
}

export function requestCurrentCoordinates(): Promise<Coordinates | null> {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve(validCoordinates(position.coords.latitude, position.coords.longitude));
        },
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
      );
    });
  }
  return nativeCoordinates();
}

async function nativeCoordinates(): Promise<Coordinates | null> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    let status = current.status;
    if (status !== Location.PermissionStatus.GRANTED) {
      const requested = await Location.requestForegroundPermissionsAsync();
      status = requested.status;
    }
    if (status !== Location.PermissionStatus.GRANTED) {
      return null;
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return validCoordinates(position.coords.latitude, position.coords.longitude);
  } catch {
    return null;
  }
}

function validCoordinates(latitude: number, longitude: number): Coordinates | null {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }
  return { latitude, longitude };
}

function normalizeCity(value: string | null) {
  const city = value?.trim();
  return city ? city : null;
}
