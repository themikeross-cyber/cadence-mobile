import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '../../components/EmptyState';
import { WeatherPanel } from '../../components/WeatherPanel';
import { ProgressRing } from '../../components/ProgressRing';
import { TaskFormSheet } from '../../components/TaskFormSheet';
import { TaskRow } from '../../components/TaskRow';
import { postTask } from '../../data/apiFetch';
import { isCompleteOn, tasksOnDate, todayKey } from '../../data/dates';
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
    rememberServerTask,
    toggleServerTask,
  } = useTasks();
  const dateKey = todayKey();
  const dayTasks = tasksOnDate(serverTasks, dateKey);
  const complete = dayTasks.filter((task) => isCompleteOn(task, dateKey)).length;
  const skipped = settings.skippedDays.includes(dateKey);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const query = search.trim().toLowerCase();
  const visibleTasks = query
    ? dayTasks.filter((task) => task.title.toLowerCase().includes(query))
    : dayTasks;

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
      return;
    }
    setCreateError(null);
    const dueDate = draft.scheduledTime ? `${dateKey}T${draft.scheduledTime}` : dateKey;
    try {
      const response = await postTask({
        title,
        dueDate,
        scheduledTime: draft.scheduledTime,
      });
      if (!response.ok) {
        const raw = await response.text();
        console.log(response);
        console.log(raw);
        let message = raw.trim();
        try {
          const parsed = JSON.parse(raw) as { error?: unknown; message?: unknown };
          if (typeof parsed.error === 'string' && parsed.error.trim()) {
            message = parsed.error.trim();
          } else if (typeof parsed.message === 'string' && parsed.message.trim()) {
            message = parsed.message.trim();
          }
        } catch {
          // The body is not JSON, so the raw text is the message.
        }
        setCreateError(`${response.status}${message ? ` ${message}` : ''}`);
        return;
      }
      const saved = await response.json();
      if (!rememberServerTask(saved)) {
        await reloadServerTasks();
      }
    } catch (error) {
      console.log(error);
      setCreateError('Could not reach the server.');
    }
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <FlatList
        data={visibleTasks}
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
        contentContainerStyle={[
          styles.list,
          visibleTasks.length === 0 && styles.emptyList,
        ]}
        ListHeaderComponent={
          <View>
            <Text style={[styles.brand, { color: colors.muted }]}>Today</Text>
            <Text style={[styles.title, { color: colors.text }]}>What matters now</Text>
            <Text style={[styles.reloadHint, { color: colors.muted }]}>
              Swipe down to reload.
            </Text>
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
            {dayTasks.length > 0 ? (
              <Text style={[styles.hint, { color: colors.muted }]}>
                Swipe a task right to complete it.
              </Text>
            ) : null}
            {createError ? (
              <Text style={[styles.createError, { color: colors.danger }]}>{createError}</Text>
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
          </View>
        }
        ListEmptyComponent={
          serverLoading && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.accent} />
              <Text style={[styles.statusText, { color: colors.muted }]}>Loading tasks...</Text>
            </View>
          ) : query && visibleTasks.length === 0 ? (
            <View style={styles.status}>
              <Text style={[styles.statusText, { color: colors.muted }]}>No matching tasks</Text>
            </View>
          ) : serverError && dayTasks.length === 0 ? (
            <View style={styles.status}>
              <Text style={[styles.statusText, { color: colors.danger }]}>{serverError}</Text>
            </View>
          ) : (
            <EmptyState
              title="Nothing scheduled"
              message="Add a task for today, then let the reminder bring you back."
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
      />

      {dayTasks.length > 0 ? (
        <Pressable
          onPress={() => setSheetOpen(true)}
          style={[styles.quickAdd, { backgroundColor: colors.accent }]}>
          <Text style={[styles.quickAddLabel, { color: colors.onAccent }]}>Add a task</Text>
        </Pressable>
      ) : null}

      <TaskFormSheet
        visible={sheetOpen}
        dateKey={dateKey}
        onClose={() => setSheetOpen(false)}
        onSubmit={saveTask}
      />
    </SafeAreaView>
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
  quickAdd: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: space.lg,
  },
  quickAddLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
