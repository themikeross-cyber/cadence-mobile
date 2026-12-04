import { router } from 'expo-router';

import { clearAuthToken, loadAuthToken } from './authToken';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000';

export function resolveApiUrl(value: string) {
  if (/^https?:\/\//i.test(value)) {
    return value;
  }
  return `${API_URL}${value.startsWith('/') ? value : `/${value}`}`;
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await loadAuthToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    await clearAuthToken();
    router.replace('/login');
  }

  return response;
}
