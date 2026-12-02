import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'auth-token';

export function saveAuthToken(token: string) {
  return AsyncStorage.setItem(TOKEN_KEY, token);
}

export function loadAuthToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export function clearAuthToken() {
  return AsyncStorage.removeItem(TOKEN_KEY);
}
