import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

import {
  cancelDailyReminder,
  scheduleDailyReminder,
  syncTaskNotifications,
} from '../notifications';
import { apiFetch } from './apiFetch';
import { loadAuthToken } from './authToken';
import { fetchServerTasks, isNetworkFailure, taskFromApi } from './serverTasks';
import { loadStore, saveSettings, saveTasks } from './storage';
import {
  defaultSettings,
  type AppSettings,
  type Task,
  type TaskDraft,
  type ThemeChoice,
} from './types';

type TaskContextValue = {
  ready: boolean;
  refreshing: boolean;
  storageError: string | null;
  tasks: Task[];
  serverTasks: Task[];
  serverLoading: boolean;
  serverError: string | null;
  settings: AppSettings;
  refresh: () => Promise<void>;
  reloadServerTasks: (signal?: AbortSignal) => Promise<void>;
  refreshServerTasks: () => Promise<void>;
  rememberServerTask: (item: unknown) => boolean;
  toggleServerTask: (id: string, dateKey: string) => Promise<string | null>;
  updateServerTask: (id: string, draft: TaskDraft) => Promise<string | null>;
  deleteServerTask: (id: string) => Promise<string | null>;
  clearError: () => void;
  addTask: (draft: TaskDraft) => void;
  updateTask: (id: string, draft: TaskDraft) => void;
  setTaskImage: (id: string, imageUrl: string) => void;
  deleteTask: (id: string) => void;
  toggleComplete: (id: string, dateKey: string) => void;
  skipDay: (dateKey: string) => void;
  setTheme: (theme: ThemeChoice) => void;
  setReminder: (hour: number, minute: number) => Promise<string>;
  clearReminder: () => Promise<string>;
  clearData: () => void;
  exportData: () => string;
};

const TaskContext = createContext<TaskContextValue | null>(null);

export function TaskProvider({ children }: { children: React.ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [ready, setReady] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [serverTasks, setServerTasks] = useState<Task[]>([]);
  const [serverLoading, setServerLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const pendingServerTasks = useRef(new Map<string, Task>());
  const reloadGeneration = useRef(0);

  const readStore = useCallback(async () => {
    const stored = await loadStore();
    setTasks(stored.tasks);
    setSettings(stored.settings);
  }, []);

  useEffect(() => {
    async function hydrate() {
      try {
        await readStore();
        setCanPersist(true);
      } catch {
        setStorageError('Could not load your tasks.');
      } finally {
        setReady(true);
      }
    }
    hydrate();
  }, [readStore]);

  useEffect(() => {
    if (!canPersist) {
      return;
    }
    saveTasks(tasks)
      .then(() => syncTaskNotifications(tasks))
      .catch(() => {
        setStorageError('Could not save your tasks.');
      });
  }, [tasks, canPersist]);

  useEffect(() => {
    if (!canPersist) {
      return;
    }
    saveSettings(settings).catch(() => {
      setStorageError('Could not save your settings.');
    });
  }, [settings, canPersist]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await readStore();
    } catch {
      setStorageError('Could not refresh your tasks.');
    } finally {
      setRefreshing(false);
    }
  }, [readStore]);

  const reloadServerTasks = useCallback(async (signal?: AbortSignal) => {
    const generation = reloadGeneration.current + 1;
    reloadGeneration.current = generation;
    setServerLoading(true);
    try {
      const next = await fetchServerTasks(signal);
      if (signal?.aborted || generation !== reloadGeneration.current) {
        return;
      }
      for (const task of next) {
        pendingServerTasks.current.delete(task.id);
      }
      const pending = [...pendingServerTasks.current.values()].filter(
        (task) => !next.some((item) => item.id === task.id),
      );
      setServerTasks([...pending, ...next]);
      setServerError(null);
    } catch (error) {
      if (
        signal?.aborted ||
        generation !== reloadGeneration.current ||
        (error instanceof Error && error.name === 'AbortError')
      ) {
        return;
      }
      setServerError(
        error instanceof Error && error.message ? error.message : 'Could not load tasks.',
      );
    } finally {
      if (!signal?.aborted && generation === reloadGeneration.current) {
        setServerLoading(false);
      }
    }
  }, []);

  const refreshServerTasks = useCallback(async () => {
    const token = await loadAuthToken();
    if (!token) {
      return;
    }
    await reloadServerTasks();
  }, [reloadServerTasks]);

  useEffect(() => {
    function onReturn() {
      void refreshServerTasks();
    }

    if (Platform.OS === 'web') {
      function onVisibility() {
        if (document.visibilityState === 'visible') {
          onReturn();
        }
      }
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('focus', onReturn);
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('focus', onReturn);
      };
    }

    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        onReturn();
      }
    });
    return () => subscription.remove();
  }, [refreshServerTasks]);

  const rememberServerTask = useCallback((item: unknown) => {
    const task = taskFromApi(item);
    if (!task) {
      return false;
    }
    pendingServerTasks.current.set(task.id, task);
    setServerTasks((current) => {
      const existing = current.findIndex((entry) => entry.id === task.id);
      if (existing === -1) {
        return [task, ...current];
      }
      const next = [...current];
      next[existing] = task;
      return next;
    });
    setServerError(null);
    return true;
  }, []);

  const toggleServerTask = useCallback((id: string, dateKey: string) => {
    const snapshot = serverTasks.find((task) => task.id === id);
    if (!snapshot) {
      return Promise.resolve<string | null>(null);
    }
    const done = !snapshot.completedDates.includes(dateKey);
    setServerTasks((current) =>
      current.map((task) =>
        task.id === id
          ? {
              ...task,
              completedDates: done
                ? [...task.completedDates, dateKey]
                : task.completedDates.filter((date) => date !== dateKey),
            }
          : task,
      ),
    );

    return (async () => {
      try {
        const response = await apiFetch(`/tasks/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ done }),
        });
        if (!response.ok) {
          let message = 'Could not update the task.';
          try {
            const body = (await response.json()) as { error?: unknown };
            if (typeof body.error === 'string' && body.error.trim()) {
              message = body.error.trim();
            }
          } catch {
            // The body is not JSON, so the fallback sentence is the message.
          }
          throw new Error(message);
        }
        setServerError(null);
        return null;
      } catch (error) {
        setServerTasks((current) =>
          current.map((task) => (task.id === id ? snapshot : task)),
        );
        const message = isNetworkFailure(error)
          ? 'Could not reach the server.'
          : error instanceof Error && error.message.trim()
            ? error.message.trim()
            : 'Could not update the task.';
        setServerError(message);
        return message;
      }
    })();
  }, [serverTasks]);

  const updateServerTask = useCallback((id: string, draft: TaskDraft) => {
    const snapshot = serverTasks.find((task) => task.id === id);
    if (!snapshot) {
      return Promise.resolve<string | null>(null);
    }
    const title = draft.title.trim();
    setServerTasks((current) =>
      current.map((task) =>
        task.id === id
          ? {
              ...task,
              title,
              scheduledDate: draft.scheduledDate,
            }
          : task,
      ),
    );

    return (async () => {
      try {
        const response = await apiFetch(`/tasks/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, dueDate: draft.scheduledDate }),
        });
        if (!response.ok) {
          let message = 'Could not update the task.';
          try {
            const body = (await response.json()) as { error?: unknown };
            if (typeof body.error === 'string' && body.error.trim()) {
              message = body.error.trim();
            }
          } catch {
            // The body is not JSON, so the fallback sentence is the message.
          }
          throw new Error(message);
        }
        setServerError(null);
        return null;
      } catch (error) {
        setServerTasks((current) =>
          current.map((task) => (task.id === id ? snapshot : task)),
        );
        const message = isNetworkFailure(error)
          ? 'Could not reach the server.'
          : error instanceof Error && error.message.trim()
            ? error.message.trim()
            : 'Could not update the task.';
        setServerError(message);
        return message;
      }
    })();
  }, [serverTasks]);

  const deleteServerTask = useCallback((id: string) => {
    const snapshot = serverTasks.find((task) => task.id === id);
    if (!snapshot) {
      return Promise.resolve('Could not delete the task.');
    }
    pendingServerTasks.current.delete(id);
    setServerTasks((current) => current.filter((task) => task.id !== id));

    return (async () => {
      try {
        const response = await apiFetch(`/tasks/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          let message = 'Could not delete the task.';
          try {
            const body = (await response.json()) as { error?: unknown };
            if (typeof body.error === 'string' && body.error.trim()) {
              message = body.error.trim();
            }
          } catch {
            // The status is enough when the body is not JSON.
          }
          throw new Error(message);
        }
        setServerError(null);
        return null;
      } catch (error) {
        pendingServerTasks.current.set(id, snapshot);
        setServerTasks((current) =>
          current.some((task) => task.id === id) ? current : [snapshot, ...current],
        );
        const message = isNetworkFailure(error)
          ? 'Could not reach the server.'
          : error instanceof Error && error.message.trim()
            ? error.message.trim()
            : 'Could not delete the task.';
        setServerError(message);
        return message;
      }
    })();
  }, [serverTasks]);

  const value = useMemo<TaskContextValue>(
    () => ({
      ready,
      refreshing,
      storageError,
      tasks,
      serverTasks,
      serverLoading,
      serverError,
      settings,
      refresh,
      reloadServerTasks,
      refreshServerTasks,
      rememberServerTask,
      toggleServerTask,
      updateServerTask,
      deleteServerTask,
      clearError: () => setStorageError(null),
      addTask: (draft) => {
        const task: Task = {
          id: `${Date.now()}`,
          title: draft.title.trim(),
          notes: draft.notes?.trim() || undefined,
          scheduledDate: draft.scheduledDate,
          completedDates: [],
          repeat: draft.repeat,
          scheduledTime: draft.scheduledTime,
        };
        setTasks((current) => [task, ...current]);
      },
      updateTask: (id, draft) => {
        setTasks((current) =>
          current.map((task) =>
            task.id === id
              ? {
                  ...task,
                  title: draft.title.trim(),
                  notes: draft.notes?.trim() || undefined,
                  scheduledDate: draft.scheduledDate,
                  repeat: draft.repeat,
                  scheduledTime: draft.scheduledTime,
                }
              : task,
          ),
        );
      },
      setTaskImage: (id, imageUrl) => {
        setTasks((current) =>
          current.map((task) => (task.id === id ? { ...task, imageUrl } : task)),
        );
        setServerTasks((current) =>
          current.map((task) => (task.id === id ? { ...task, imageUrl } : task)),
        );
        const pending = pendingServerTasks.current.get(id);
        if (pending) {
          pendingServerTasks.current.set(id, { ...pending, imageUrl });
        }
      },
      deleteTask: (id) => {
        setTasks((current) => current.filter((task) => task.id !== id));
      },
      toggleComplete: (id, dateKey) => {
        setTasks((current) =>
          current.map((task) => {
            if (task.id !== id) {
              return task;
            }
            const completed = task.completedDates.includes(dateKey);
            return {
              ...task,
              completedDates: completed
                ? task.completedDates.filter((date) => date !== dateKey)
                : [...task.completedDates, dateKey],
            };
          }),
        );
      },
      skipDay: (dateKey) => {
        setSettings((current) =>
          current.skippedDays.includes(dateKey)
            ? current
            : { ...current, skippedDays: [...current.skippedDays, dateKey] },
        );
      },
      setTheme: (theme) => {
        setSettings((current) => ({ ...current, theme }));
      },
      setReminder: async (hour, minute) => {
        setSettings((current) => ({
          ...current,
          reminderEnabled: true,
          reminderHour: hour,
          reminderMinute: minute,
        }));
        return scheduleDailyReminder(hour, minute);
      },
      clearReminder: async () => {
        setSettings((current) => ({ ...current, reminderEnabled: false }));
        return cancelDailyReminder();
      },
      clearData: () => {
        setTasks([]);
        setSettings((current) => ({ ...current, skippedDays: [] }));
      },
      exportData: () =>
        JSON.stringify(
          {
            tasks,
            skippedDays: settings.skippedDays,
            reminder: settings.reminderEnabled
              ? {
                  hour: settings.reminderHour,
                  minute: settings.reminderMinute,
                }
              : null,
          },
          null,
          2,
        ),
    }),
    [
      ready,
      refreshing,
      storageError,
      tasks,
      serverTasks,
      serverLoading,
      serverError,
      settings,
      refresh,
      reloadServerTasks,
      refreshServerTasks,
      rememberServerTask,
      toggleServerTask,
      updateServerTask,
      deleteServerTask,
    ],
  );

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTasks() {
  const value = useContext(TaskContext);
  if (!value) {
    throw new Error('useTasks must be used within TaskProvider');
  }
  return value;
}
