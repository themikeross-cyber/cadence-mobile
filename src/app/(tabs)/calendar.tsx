import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CalendarMonth } from '../../components/CalendarMonth';
import { ScreenColumn } from '../../components/ScreenColumn';
import { NotificationBanner } from '../../components/NotificationBanner';
import { EmptyState } from '../../components/EmptyState';
import { TaskFormSheet } from '../../components/TaskFormSheet';
import { TaskRow } from '../../components/TaskRow';
import {
  formatLongDate,
  formatShortDate,
  formatMonth,
  shiftMonth,
  tasksOnDate,
  todayKey,
} from '../../data/dates';
import { apiFetch } from '../../data/apiFetch';
import { useTasks } from '../../data/TaskProvider';
import type { TaskDraft } from '../../data/types';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space, type } from '../../theme/tokens';

export default function CalendarScreen() {
  const { colors } = useTheme();
  const {
    settings,
    storageError,
    clearError,
    serverTasks,
    serverLoading,
    serverError,
    reloadServerTasks,
    rememberServerTask,
    toggleServerTask,
  } = useTasks();
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dayTasks = tasksOnDate(serverTasks, selectedKey);
  const query = search.trim().toLowerCase();
  const matches = query
    ? serverTasks.filter((task) => task.title.toLowerCase().includes(query))
    : [];

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void reloadServerTasks(controller.signal);
      return () => controller.abort();
    }, [reloadServerTasks]),
  );

  function openTask(id: string, dateKey: string) {
    router.push({ pathname: '/task/[id]', params: { id, date: dateKey } });
  }

  async function saveTask(draft: TaskDraft) {
    const title = draft.title.trim();
    if (!title) {
      return null;
    }
    try {
      const response = await apiFetch('/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          dueDate: draft.scheduledDate,
        }),
      });
      if (!response.ok) {
        let message = 'Could not save the task.';
        try {
          const body = (await response.json()) as { error?: unknown };
          if (typeof body.error === 'string' && body.error.trim()) {
            message = body.error.trim();
          }
        } catch {
          // The body is not JSON, so the fallback sentence is the message.
        }
        return message;
      }
      const saved = await response.json();
      if (!rememberServerTask(saved)) {
        await reloadServerTasks();
      }
      return null;
    } catch {
      return 'Could not reach the server.';
    }
  }

  return (
    <ScreenColumn>
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={query ? [] : dayTasks}
        keyExtractor={(task) => task.id}
        refreshControl={
          <RefreshControl
            refreshing={serverLoading}
            onRefresh={() => {
              void reloadServerTasks();
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <View>
                <Text style={[styles.brand, { color: colors.muted }]}>Calendar</Text>
                <Text style={[styles.title, { color: colors.text }]}>{formatMonth(month)}</Text>
              </View>
              <View style={styles.arrows}>
                <Pressable
                  onPress={() => setMonth((current) => shiftMonth(current, -1))}
                  style={[styles.arrow, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.arrowLabel, { color: colors.text }]}>‹</Text>
                </Pressable>
                <Pressable
                  onPress={() => setMonth((current) => shiftMonth(current, 1))}
                  style={[styles.arrow, { backgroundColor: colors.surface }]}>
                  <Text style={[styles.arrowLabel, { color: colors.text }]}>›</Text>
                </Pressable>
              </View>
            </View>
            {Platform.OS !== 'web' ? (
              <Text style={[styles.reloadHint, { color: colors.muted }]}>
                Swipe down to reload.
              </Text>
            ) : null}

            <TextInput
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Search tasks"
              placeholderTextColor={colors.muted}
              style={[
                styles.search,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />

            {query ? (
              <View style={styles.results}>
                {matches.length === 0 ? (
                  <Text style={[styles.dayMeta, { color: colors.muted }]}>No matching tasks</Text>
                ) : (
                  matches.map((task) => (
                    <View key={task.id} style={styles.result}>
                      <Text style={[styles.dayMeta, { color: colors.muted }]}>
                        {formatShortDate(task.scheduledDate)}
                      </Text>
                      <TaskRow
                        task={task}
                        dateKey={task.scheduledDate}
                        onToggle={toggleServerTask}
                        onOpen={openTask}
                      />
                    </View>
                  ))
                )}
              </View>
            ) : null}

            {serverError && (query || dayTasks.length > 0) ? (
              <Text style={[styles.createError, { color: colors.danger }]}>{serverError}</Text>
            ) : null}

            {storageError ? (
              <Pressable
                onPress={clearError}
                style={[styles.error, { backgroundColor: colors.danger }]}>
                <Text style={styles.errorText}>{storageError}</Text>
              </Pressable>
            ) : null}

            <NotificationBanner />

            <CalendarMonth
              month={month}
              tasks={serverTasks}
              skippedDays={settings.skippedDays}
              selectedKey={selectedKey}
              onSelect={setSelectedKey}
              onShift={(amount) => setMonth((current) => shiftMonth(current, amount))}
            />

            <View style={styles.dayHeader}>
              <View style={styles.dayCopy}>
                <Text style={[styles.dayTitle, { color: colors.text }]}>
                  {formatLongDate(selectedKey)}
                </Text>
                {dayTasks.length === 0 && (serverLoading || serverError) ? null : (
                  <Text style={[styles.dayMeta, { color: colors.muted }]}>
                    {dayTasks.length === 0
                      ? 'No tasks yet'
                      : `${dayTasks.length} scheduled`}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={() => setSheetOpen(true)}
                style={[styles.add, { backgroundColor: colors.accent }]}>
                <Text style={[styles.addLabel, { color: colors.onAccent }]}>Add</Text>
              </Pressable>
            </View>
          </View>
        }
        contentContainerStyle={[
          styles.list,
          !query && dayTasks.length === 0 && styles.emptyList,
        ]}
        ListEmptyComponent={
          query ? undefined : serverLoading && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.accent} />
              <Text style={[styles.statusText, { color: colors.muted }]}>Loading tasks...</Text>
            </View>
          ) : serverError && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <Text style={[styles.statusText, { color: colors.danger }]}>{serverError}</Text>
            </View>
          ) : (
            <EmptyState
              title="Nothing due this day"
              message="Add a task to get started."
              actionLabel="Add a task"
              onAction={() => setSheetOpen(true)}
            />
          )
        }
        renderItem={({ item }) => (
          <TaskRow
            task={item}
            dateKey={selectedKey}
            onToggle={toggleServerTask}
            onOpen={openTask}
          />
        )}
      />

      <TaskFormSheet
        visible={sheetOpen}
        dateKey={selectedKey}
        onClose={() => setSheetOpen(false)}
        onSubmit={saveTask}
      />
    </SafeAreaView>
    </ScreenColumn>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: space.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingTop: space.sm,
    marginBottom: space.lg,
  },
  brand: {
    fontSize: type.caption,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  reloadHint: {
    fontSize: type.caption,
    marginTop: -space.sm,
    marginBottom: space.md,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
  },
  arrows: {
    flexDirection: 'row',
    gap: space.sm,
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLabel: {
    fontSize: 22,
    lineHeight: 24,
  },
  createError: {
    fontSize: type.body,
    marginBottom: space.md,
  },
  search: {
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontSize: type.body,
    marginBottom: space.md,
  },
  results: {
    gap: space.md,
    marginBottom: space.lg,
  },
  result: {
    gap: space.xs,
  },
  error: {
    borderRadius: radius.control,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    marginBottom: space.md,
  },
  errorText: {
    color: '#1C1A1B',
    fontSize: type.caption,
    textAlign: 'center',
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.lg,
    marginBottom: space.md,
    gap: space.md,
  },
  dayCopy: {
    flex: 1,
    gap: space.xs,
  },
  dayTitle: {
    fontSize: type.body,
    fontWeight: '700',
  },
  dayMeta: {
    fontSize: type.caption,
  },
  add: {
    borderRadius: radius.control,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
  addLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  status: {
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xl,
  },
  statusText: {
    fontSize: type.body,
    textAlign: 'center',
  },
  list: {
    gap: space.md,
    paddingBottom: space.xxl,
  },
  emptyList: {
    flexGrow: 1,
  },
});
