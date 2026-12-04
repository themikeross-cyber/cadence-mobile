import { Platform } from 'react-native';

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

let saved: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();

export function getInstallPrompt() {
  return saved;
}

export function subscribeInstallPrompt(
  listener: (event: BeforeInstallPromptEvent | null) => void,
) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearInstallPrompt() {
  saved = null;
  listeners.forEach((listener) => listener(null));
}

function remember(event: Event) {
  event.preventDefault();
  saved = event as BeforeInstallPromptEvent;
  listeners.forEach((listener) => listener(saved));
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', remember);
}
