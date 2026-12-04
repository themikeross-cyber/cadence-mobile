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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '../../components/EmptyState';
import { InstallBanner } from '../../components/InstallBanner';
import { QuoteOfTheDay } from '../../components/QuoteOfTheDay';
import { ScreenColumn } from '../../components/ScreenColumn';
import { WeatherPanel } from '../../components/WeatherPanel';
import { ProgressRing } from '../../components/ProgressRing';
import { TaskFormSheet } from '../../components/TaskFormSheet';
import { TaskRow } from '../../components/TaskRow';
import { apiFetch } from '../../data/apiFetch';
import { formatShortDate, isCompleteOn, overdueTasks, tasksOnDate, todayKey } from '../../data/dates';
import { useTasks } from '../../data/TaskProvider';
import type { TaskDraft } from '../../data/types';
import { hapticSelect } from '../../haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space, type } from '../../theme/tokens';

export default function TodayScreen() {
  const { colors } = useTheme();
  const {
    settings,
    skipDay,
    serverTasks,
    serverLoading,
    serverError,
    reloadServerTasks,
    refreshServerTasks,
    rememberServerTask,
    toggleServerTask,
  } = useTasks();
  const dateKey = todayKey();
  const dayTasks = tasksOnDate(serverTasks, dateKey);
  const lateTasks = overdueTasks(serverTasks, dateKey);
  const complete = dayTasks.filter((task) => isCompleteOn(task, dateKey)).length;
  const skipped = settings.skippedDays.includes(dateKey);
  const [sheetOpen, setSheetOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      void reloadServerTasks(controller.signal);
      return () => controller.abort();
    }, [reloadServerTasks]),
  );

  function openTask(id: string, selectedDate: string) {
    router.push({ pathname: '/task/[id]', params: { id, date: selectedDate } });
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
          dueDate: dateKey,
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
        data={dayTasks}
        keyExtractor={(task) => task.id}
        refreshControl={
          <RefreshControl
            refreshing={serverLoading}
            onRefresh={() => {
              void refreshServerTasks();
            }}
            tintColor={colors.accent}
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
          />
        }
        contentContainerStyle={[
          styles.list,
          dayTasks.length === 0 && styles.emptyList,
        ]}
        ListHeaderComponent={
          <View>
            <InstallBanner />
            <Text style={[styles.brand, { color: colors.muted }]}>Today</Text>
            <Text style={[styles.title, { color: colors.text }]}>What matters now</Text>
            {Platform.OS !== 'web' ? (
              <Text style={[styles.reloadHint, { color: colors.muted }]}>
                Swipe down to reload.
              </Text>
            ) : null}
            <WeatherPanel />
            <View style={styles.progress}>
              <ProgressRing complete={complete} total={dayTasks.length} />
            </View>
            {skipped ? (
              <Text style={[styles.note, { color: colors.muted }]}>
                Today is skipped. Your streak stays intact.
              </Text>
            ) : dayTasks.length > 0 && complete < dayTasks.length ? (
              <Pressable
                onPress={() => {
                  hapticSelect();
                  skipDay(dateKey);
                }}
                style={styles.skip}>
                <Text style={[styles.skipLabel, { color: colors.accent }]}>Skip today</Text>
              </Pressable>
            ) : null}
            {Platform.OS !== 'web' && (dayTasks.length > 0 || lateTasks.length > 0) ? (
              <Text style={[styles.hint, { color: colors.muted }]}>
                Swipe a task right to complete it.
              </Text>
            ) : null}
            {lateTasks.length > 0 ? (
              <View style={styles.overdue}>
                <Text style={[styles.section, { color: colors.danger }]}>Overdue</Text>
                {lateTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    dateKey={task.scheduledDate}
                    dateLabel={`Due ${formatShortDate(task.scheduledDate)}`}
                    overdue
                    onToggle={toggleServerTask}
                    onOpen={openTask}
                  />
                ))}
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Text style={[styles.section, { color: colors.text }]}>Today</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          lateTasks.length > 0 ? undefined : serverLoading && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.accent} />
              <Text style={[styles.statusText, { color: colors.muted }]}>Loading tasks...</Text>
            </View>
          ) : serverError && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <Text style={[styles.statusText, { color: colors.danger }]}>{serverError}</Text>
              <Pressable
                onPress={() => {
                  void reloadServerTasks();
                }}
                style={({ pressed }) => [
                  styles.retry,
                  { backgroundColor: colors.accent, opacity: pressed ? 0.86 : 1 },
                ]}>
                <Text style={[styles.retryLabel, { color: colors.onAccent }]}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <EmptyState
              title="Nothing due today"
              message="Add a task to get started."
              actionLabel="Add a task"
              onAction={() => setSheetOpen(true)}
            />
          )
        }
        renderItem={({ item }) => (
          <TaskRow
            task={item}
            dateKey={dateKey}
            onToggle={toggleServerTask}
            onOpen={openTask}
          />
        )}
        ListFooterComponent={
          <View style={styles.footer}>
            {dayTasks.length > 0 ? (
              <Pressable
                onPress={() => setSheetOpen(true)}
                style={[styles.quickAdd, { backgroundColor: colors.accent }]}>
                <Text style={[styles.quickAddLabel, { color: colors.onAccent }]}>Add a task</Text>
              </Pressable>
            ) : null}
            <QuoteOfTheDay compact />
          </View>
        }
      />

      <TaskFormSheet
        visible={sheetOpen}
        dateKey={dateKey}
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
  brand: {
    fontSize: type.caption,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: space.sm,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
    marginBottom: space.xs,
  },
  reloadHint: {
    fontSize: type.caption,
    marginBottom: space.lg,
  },
  progress: {
    marginBottom: space.md,
  },
  note: {
    fontSize: type.caption,
    marginBottom: space.md,
  },
  skip: {
    alignSelf: 'flex-start',
    marginBottom: space.md,
  },
  skipLabel: {
    fontSize: type.body,
    fontWeight: '600',
  },
  hint: {
    fontSize: type.caption,
    marginBottom: space.md,
  },
  section: {
    fontSize: type.body,
    fontWeight: '700',
  },
  overdue: {
    gap: space.md,
    marginBottom: space.lg,
  },
  divider: {
    height: 1,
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
  retry: {
    marginTop: space.sm,
    borderRadius: radius.control,
    paddingVertical: 14,
    paddingHorizontal: space.xl,
  },
  retryLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  list: {
    gap: space.md,
    paddingBottom: space.xxl,
  },
  emptyList: {
    flexGrow: 1,
  },
  footer: {
    gap: space.md,
    marginTop: space.md,
  },
  quickAdd: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
  },
  quickAddLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
