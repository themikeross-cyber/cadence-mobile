import { useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import {
  BottomTabBarHeightCallbackContext,
  type BottomTabBarProps,
} from 'expo-router/js-tabs';

import {
  CalendarIcon,
  SettingsIcon,
  StatsIcon,
  TodayIcon,
} from '../../components/Icons';
import { QuoteOfTheDay } from '../../components/QuoteOfTheDay';
import { loadAuthToken } from '../../data/authToken';
import { useTheme } from '../../theme/ThemeProvider';

function CadenceTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const onHeightChange = useContext(BottomTabBarHeightCallbackContext);

  return (
    <View
      style={{ backgroundColor: colors.background, paddingBottom: insets.bottom }}
      onLayout={(event) => onHeightChange?.(event.nativeEvent.layout.height)}>
      <QuoteOfTheDay />
      <View style={[styles.tabs, { borderTopColor: colors.border }]}>
        {state.routes.map((route, index) => {
          const focused = index === state.index;
          const { options } = descriptors[route.key];
          const color = focused ? colors.accent : colors.muted;
          const label = options.title ?? route.name;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              onPress={() => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              style={styles.tab}>
              {options.tabBarIcon?.({ focused, color, size: 24 })}
              <Text style={[styles.tabLabel, { color }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabLayout() {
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

  return (
    <Tabs
      tabBar={(props) => <CadenceTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color }) => <CalendarIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="today"
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => <TodayIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color }) => <StatsIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <SettingsIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  checking: {
    flex: 1,
  },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingBottom: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
