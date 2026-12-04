import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  clearInstallPrompt,
  getInstallPrompt,
  subscribeInstallPrompt,
  type BeforeInstallPromptEvent,
} from '../data/installPrompt';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

const DISMISS_KEY = 'cadence-install-dismissed';

function isStandalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
  );
}

function isIos() {
  const ua = window.navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  );
}

function wasDismissed() {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function InstallBanner() {
  const { colors } = useTheme();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (Platform.OS !== 'web' || wasDismissed() || isStandalone()) {
      return;
    }

    const iosDevice = isIos();
    setIos(iosDevice);
    if (iosDevice) {
      setHidden(false);
    }

    const unsubscribe = subscribeInstallPrompt((event) => {
      setDeferred(event);
      if (event) {
        setHidden(false);
      }
    });

    const existing = getInstallPrompt();
    if (existing) {
      setDeferred(existing);
      setHidden(false);
    }

    function onInstalled() {
      clearInstallPrompt();
      setHidden(true);
    }

    window.addEventListener('appinstalled', onInstalled);
    return () => {
      unsubscribe();
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Hide for this visit when storage is blocked.
    }
    setHidden(true);
  }

  async function install() {
    if (!deferred) {
      return;
    }
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      clearInstallPrompt();
      if (choice.outcome === 'accepted') {
        setHidden(true);
      }
    } catch {
      clearInstallPrompt();
    }
  }

  if (Platform.OS !== 'web' || hidden) {
    return null;
  }

  const showInstall = deferred != null;
  if (!showInstall && !ios) {
    return null;
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.message, { color: colors.text }]}>
        {showInstall
          ? 'Install Cadence on your home screen'
          : 'Install Cadence: tap Share, then Add to Home Screen.'}
      </Text>
      {showInstall ? (
        <Pressable
          onPress={() => {
            void install();
          }}
          style={[styles.install, { backgroundColor: colors.accent }]}
          accessibilityRole="button"
          accessibilityLabel="Install">
          <Text style={[styles.installLabel, { color: colors.onAccent }]}>Install</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={dismiss}
        style={styles.dismiss}
        accessibilityRole="button"
        accessibilityLabel="Dismiss">
        <Text style={[styles.dismissMark, { color: colors.muted }]}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.md,
    marginBottom: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  message: {
    flex: 1,
    fontSize: type.body,
    lineHeight: 22,
  },
  install: {
    borderRadius: radius.control,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  installLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  dismiss: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissMark: {
    fontSize: 18,
    lineHeight: 18,
    fontWeight: '600',
  },
});
