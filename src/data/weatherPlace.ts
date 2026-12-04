import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const STORAGE_KEY = 'cadence-weather-place';

export type WeatherPlace =
  | { source: 'device' }
  | { source: 'city'; city: string }
  | { source: 'manual' };

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export async function loadWeatherPlace(): Promise<WeatherPlace | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { source?: unknown; city?: unknown };
    if (parsed.source === 'device' || parsed.source === 'manual') {
      return { source: parsed.source };
    }
    if (parsed.source === 'city' && typeof parsed.city === 'string' && parsed.city.trim()) {
      return { source: 'city', city: parsed.city.trim() };
    }
  } catch {
    // A bad saved value is treated as no choice.
  }
  return null;
}

export async function saveWeatherPlace(place: WeatherPlace) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(place));
}

export async function readDeviceCoordinates(): Promise<Coordinates | null> {
  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const { latitude, longitude } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }
  return { latitude, longitude };
}

export async function ensureDeviceCoordinates(ask: boolean): Promise<
  | { status: 'granted'; coordinates: Coordinates }
  | { status: 'denied' }
  | { status: 'unavailable' }
> {
  const current = await Location.getForegroundPermissionsAsync();
  let status = current.status;
  if (status !== Location.PermissionStatus.GRANTED && ask) {
    const requested = await Location.requestForegroundPermissionsAsync();
    status = requested.status;
  }
  if (status !== Location.PermissionStatus.GRANTED) {
    return { status: 'denied' };
  }
  try {
    const coordinates = await readDeviceCoordinates();
    if (!coordinates) {
      return { status: 'unavailable' };
    }
    return { status: 'granted', coordinates };
  } catch {
    return { status: 'unavailable' };
  }
}
