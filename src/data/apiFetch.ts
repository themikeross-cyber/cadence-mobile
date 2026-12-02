import { router } from 'expo-router';

import { clearAuthToken, loadAuthToken } from './authToken';

const API_ROOT = 'http://localhost:4000';

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await loadAuthToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_ROOT}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    await clearAuthToken();
    router.replace('/login');
  }

  return response;
}
