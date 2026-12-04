import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';

import { loadAuthToken } from '../data/authToken';
import { useTheme } from '../theme/ThemeProvider';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    loadAuthToken()
      .then((token) => {
        if (active) {
          setAllowed(Boolean(token));
        }
      })
      .catch(() => {
        if (active) {
          setAllowed(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  if (allowed === null) {
    return <View style={[styles.checking, { backgroundColor: colors.background }]} />;
  }
  if (!allowed) {
    return <Redirect href="/login" />;
  }
  return children;
}

const styles = StyleSheet.create({
  checking: {
    flex: 1,
  },
});
