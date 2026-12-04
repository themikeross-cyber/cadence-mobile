import { useContext } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Tabs } from 'expo-router';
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
import { RequireAuth } from '../../components/RequireAuth';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space, type } from '../../theme/tokens';

const SIDEBAR_ORDER = ['today', 'calendar', 'stats', 'settings'];

export const unstable_settings = {
  anchor: 'today',
};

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
      <View style={[styles.tabs, { borderTopColor: colors.border }]}>
        {state.routes.map((route, index) => {
          if (route.name === 'index') {
            return null;
          }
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

function CadenceSidebar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: BottomTabBarProps) {
  const { colors } = useTheme();
  const routes = SIDEBAR_ORDER.flatMap((name) => {
    const route = state.routes.find((item) => item.name === name);
    return route ? [route] : [];
  });

  return (
    <View
      style={[
        styles.sidebar,
        {
          backgroundColor: colors.surface,
          borderRightColor: colors.border,
          paddingTop: insets.top + space.lg,
          paddingRight: space.lg,
          paddingBottom: insets.bottom + space.lg,
          paddingLeft: insets.left + space.lg,
        },
      ]}>
      <Text style={[styles.sidebarBrand, { color: colors.text }]}>Cadence</Text>
      {routes.map((route) => {
        const focused = state.routes[state.index]?.key === route.key;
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
            style={[
              styles.sidebarItem,
              focused ? { backgroundColor: `${colors.accent}24` } : null,
            ]}>
            {options.tabBarIcon?.({ focused, color, size: 24 })}
            <Text style={[styles.sidebarLabel, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const sidebar = Platform.OS === 'web' && width >= 1024;

  return (
    <RequireAuth>
    <Tabs
      tabBar={(props) =>
        sidebar ? <CadenceSidebar {...props} /> : <CadenceTabBar {...props} />
      }
      screenOptions={{
        headerShown: false,
        tabBarPosition: sidebar ? 'left' : 'bottom',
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
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="today"
        options={{
          title: 'Today',
          tabBarIcon: ({ color }) => <TodayIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color }) => <CalendarIcon color={color} />,
        }}
      />
      <Tabs.Screen name="index" options={{ href: null }} />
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
    </RequireAuth>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 6,
    width: '100%',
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
  sidebar: {
    width: 220,
    borderRightWidth: 1,
  },
  sidebarBrand: {
    fontSize: type.title,
    fontWeight: '700',
    marginBottom: space.lg,
  },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
  sidebarLabel: {
    fontSize: type.body,
    fontWeight: '600',
  },
});
