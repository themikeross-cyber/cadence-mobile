import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { RequireAuth } from '../../components/RequireAuth';
import { ScreenColumn } from '../../components/ScreenColumn';
import { TaskFormSheet } from '../../components/TaskFormSheet';
import { apiFetch, resolveApiUrl } from '../../data/apiFetch';
import {
  formatScheduledTime,
  formatShortDate,
  isCompleteOn,
  occursOn,
  repeatLabel,
  upcomingDates,
} from '../../data/dates';
import { isNetworkFailure } from '../../data/serverTasks';
import { useTasks } from '../../data/TaskProvider';
import type { Task, TaskDraft } from '../../data/types';
import { hapticComplete, hapticDelete } from '../../haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, space, type } from '../../theme/tokens';

export default function TaskDetailScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string; date?: string; apiId?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const apiId = Array.isArray(params.apiId) ? params.apiId[0] : params.apiId;
  const dateParam = Array.isArray(params.date) ? params.date[0] : params.date;
  const taskId = apiId || id;
  const {
    serverTasks,
    toggleServerTask,
    updateServerTask,
    deleteServerTask,
    updateTask,
    setTaskImage,
    rememberServerTask,
  } = useTasks();
  const serverTasksRef = useRef(serverTasks);
  serverTasksRef.current = serverTasks;
  const [held, setHeld] = useState<Task | null>(null);
  const [fetching, setFetching] = useState(
    () => !serverTasks.some((item) => item.id === taskId),
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [fetchAttempt, setFetchAttempt] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const task = serverTasks.find((item) => item.id === taskId) ?? held;
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const dateKey =
    task && dateParam && occursOn(task, dateParam) ? dateParam : task?.scheduledDate;
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!taskId) {
      setFetching(false);
      setNotFound(true);
      return;
    }
    if (serverTasksRef.current.some((item) => item.id === taskId)) {
      setFetching(false);
      setLoadError(null);
      setNotFound(false);
      return;
    }
    const controller = new AbortController();
    let active = true;
    setFetching(true);
    setLoadError(null);
    setNotFound(false);
    void (async () => {
      try {
        const response = await apiFetch(`/tasks/${encodeURIComponent(taskId)}`, {
          signal: controller.signal,
        });
        if (!active || controller.signal.aborted) {
          return;
        }
        if (response.status === 404) {
          setNotFound(true);
          setFetching(false);
          return;
        }
        if (!response.ok) {
          setLoadError(await readResponseError(response, 'Could not load the task.'));
          setFetching(false);
          return;
        }
        const body = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        if (!rememberServerTask(body)) {
          setLoadError('Could not load the task.');
          setFetching(false);
          return;
        }
        setFetching(false);
      } catch (error) {
        if (
          !active ||
          controller.signal.aborted ||
          (error instanceof Error && error.name === 'AbortError')
        ) {
          return;
        }
        setLoadError(
          isNetworkFailure(error) ? 'Could not reach the server.' : 'Could not load the task.',
        );
        setFetching(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [taskId, fetchAttempt, rememberServerTask]);

  useEffect(() => {
    setImageUrl(task?.imageUrl ? resolveApiUrl(task.imageUrl) : null);
  }, [task?.id, task?.imageUrl]);

  async function saveEdit(draft: TaskDraft) {
    if (!task) {
      return 'Could not update the task.';
    }
    if (serverTasks.some((item) => item.id === task.id)) {
      return updateServerTask(task.id, draft);
    }
    updateTask(task.id, draft);
    return null;
  }

  async function confirmDelete() {
    if (!task) {
      return;
    }
    hapticDelete();
    setDeleteOpen(false);
    setHeld(task);
    setActionError(null);
    const message = await deleteServerTask(task.id);
    if (!message) {
      router.back();
      return;
    }
    setHeld(null);
    setActionError(message);
  }

  function rememberImage(next: string) {
    setImageUrl(next);
    if (task) {
      setTaskImage(task.id, next);
    }
  }

  const done = task && dateKey ? isCompleteOn(task, dateKey) : false;
  const missing = !task && notFound && !fetching && !loadError;

  return (
    <RequireAuth>
    <ScreenColumn>
    <SafeAreaView
      edges={['bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: task ? 'Task' : missing ? 'Not found' : 'Task',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
      {task && dateKey ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{task.title}</Text>
          {task.notes?.trim() ? (
            <Text style={[styles.body, { color: colors.muted }]}>{task.notes}</Text>
          ) : null}
          {taskId ? (
            <TaskPhoto taskId={taskId} imageUrl={imageUrl} onUploaded={rememberImage} />
          ) : null}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Row label="Due" value={formatShortDate(task.scheduledDate)} />
            {task.scheduledTime ? (
              <Row label="Time" value={formatScheduledTime(task.scheduledTime)} />
            ) : null}
            {task.repeat !== 'none' ? (
              <Row label="Repeat" value={repeatLabel(task.repeat, task.scheduledDate)} />
            ) : null}
            <Row label="Status" value={done ? 'Completed' : 'Not completed'} />
          </View>
          {task.repeat !== 'none' ? (
            <>
              <Text style={[styles.section, { color: colors.text }]}>Assigned days</Text>
              <Text style={[styles.body, { color: colors.muted }]}>
                {upcomingDates(task).map(formatShortDate).join('  ·  ')}
              </Text>
            </>
          ) : null}
          {actionError ? (
            <Text style={[styles.actionError, { color: colors.danger }]}>{actionError}</Text>
          ) : null}
          <Pressable
            onPress={() => {
              if (!done) {
                hapticComplete();
              }
              setActionError(null);
              void toggleServerTask(task.id, dateKey).then((message) => {
                if (message) {
                  setActionError(message);
                }
              });
            }}
            style={[styles.primary, { backgroundColor: colors.accent }]}>
            <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>
              {done ? 'Mark not complete' : 'Complete'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setEditing(true)}
            style={[styles.secondary, { borderColor: colors.border }]}>
            <Text style={[styles.secondaryLabel, { color: colors.text }]}>Edit</Text>
          </Pressable>
          <Pressable onPress={() => setDeleteOpen(true)} style={styles.delete}>
            <Text style={[styles.deleteLabel, { color: colors.danger }]}>Delete</Text>
          </Pressable>
        </ScrollView>
      ) : loadError ? (
        <View style={styles.missing}>
          <Text style={[styles.actionError, { color: colors.danger }]}>{loadError}</Text>
          <Pressable
            onPress={() => setFetchAttempt((current) => current + 1)}
            style={[styles.primary, { backgroundColor: colors.accent }]}>
            <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>Try again</Text>
          </Pressable>
        </View>
      ) : missing ? (
        <View style={styles.missing}>
          <Text style={[styles.title, { color: colors.text }]}>Task not found</Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.primary, { backgroundColor: colors.accent }]}>
            <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>Back</Text>
          </Pressable>
        </View>
      ) : !task ? (
        <View style={styles.missing}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : null}

      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this task?"
        message="This permanently deletes the task."
        confirmLabel="Delete"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={confirmDelete}
      />

      <TaskFormSheet
        visible={editing}
        dateKey={dateKey ?? task?.scheduledDate ?? ''}
        task={task}
        onClose={() => setEditing(false)}
        onSubmit={saveEdit}
      />
    </SafeAreaView>
    </ScreenColumn>
    </RequireAuth>
  );
}

function TaskPhoto({
  taskId,
  imageUrl,
  onUploaded,
}: {
  taskId: string;
  imageUrl: string | null;
  onUploaded: (imageUrl: string) => void;
}) {
  const { colors } = useTheme();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputId = `task-photo-${taskId}`;

  async function uploadImage() {
    if (!selectedFile || uploading) {
      return;
    }
    setUploading(true);
    setErrorMessage(null);
    try {
      const form = new FormData();
      form.append('image', selectedFile);
      const response = await apiFetch(`/api/tasks/${taskId}/image`, {
        method: 'POST',
        body: form,
      });
      if (!response.ok) {
        let message = 'Could not upload the image.';
        try {
          const body = (await response.json()) as { error?: unknown };
          if (typeof body.error === 'string' && body.error.trim()) {
            message = body.error;
          }
        } catch {
          // The status is enough when the body is not JSON.
        }
        throw new Error(message);
      }
      const body = (await response.json()) as { imageUrl?: unknown };
      const next = readImageUrl(body.imageUrl);
      if (!next) {
        throw new Error('The server did not return an image URL.');
      }
      onUploaded(next);
      setSelectedFile(null);
      setInputKey((key) => key + 1);
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message ? error.message : 'Could not upload the image.',
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.rowLabel, { color: colors.muted }]}>Photo</Text>
      {imageUrl ? (
        Platform.OS === 'web' ? (
          <a href={imageUrl} target="_blank" rel="noreferrer" style={webPhotoLinkStyle}>
            <img src={imageUrl} alt="Task photo" style={webPhotoStyle} />
          </a>
        ) : (
          <Image source={{ uri: imageUrl }} resizeMode="contain" style={styles.photo} />
        )
      ) : null}
      {Platform.OS === 'web' ? (
        <View style={styles.fileRow}>
          <label htmlFor={fileInputId} style={choosePhotoStyle(colors.accent, colors.onAccent)}>
            Choose photo
          </label>
          <input
            id={fileInputId}
            key={inputKey}
            type="file"
            accept="image/*"
            onChange={(event) => {
              setSelectedFile(event.target.files?.[0] ?? null);
              setErrorMessage(null);
            }}
            style={hiddenFileInputStyle}
          />
          {selectedFile ? (
            <Text numberOfLines={1} style={[styles.fileName, styles.fileChoice, { color: colors.text }]}>
              {selectedFile.name}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.fileName, { color: colors.muted }]}>
          Choose a photo from the browser version of Cadence.
        </Text>
      )}
      {errorMessage ? (
        <Text style={[styles.fileName, { color: colors.danger }]}>{errorMessage}</Text>
      ) : null}
      <Pressable
        disabled={uploading || !selectedFile}
        onPress={() => {
          void uploadImage();
        }}
        style={[
          styles.primary,
          {
            backgroundColor: colors.accent,
            opacity: uploading || !selectedFile ? 0.5 : 1,
            marginTop: 0,
          },
        ]}>
        <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>
          {uploading ? 'Uploading...' : 'Upload'}
        </Text>
      </Pressable>
    </View>
  );
}

async function readResponseError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === 'string' && body.error.trim()) {
      return body.error.trim();
    }
  } catch {
    // The body is not JSON, so the fallback sentence is the message.
  }
  return fallback;
}

function readImageUrl(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  return resolveApiUrl(value.trim());
}

function choosePhotoStyle(backgroundColor: string, color: string) {
  return {
    backgroundColor,
    color,
    borderRadius: radius.control,
    paddingTop: 14,
    paddingBottom: 14,
    paddingLeft: space.lg,
    paddingRight: space.lg,
    fontSize: type.body,
    fontWeight: 700,
    lineHeight: '20px',
    cursor: 'pointer',
    textAlign: 'center' as const,
    flexShrink: 0,
  };
}

const hiddenFileInputStyle = {
  position: 'absolute' as const,
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap' as const,
  border: 0,
  opacity: 0,
};

const webPhotoLinkStyle = {
  display: 'block',
  width: '100%',
};

const webPhotoStyle = {
  width: '100%',
  maxWidth: 640,
  height: 'auto',
  maxHeight: '60vh',
  objectFit: 'contain' as const,
  borderRadius: radius.card,
  display: 'block',
  marginLeft: 'auto',
  marginRight: 'auto',
};

function Row({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: space.lg,
    gap: space.md,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: space.lg,
  },
  title: {
    fontSize: type.title,
    fontWeight: '700',
  },
  body: {
    fontSize: type.body,
    lineHeight: 24,
  },
  actionError: {
    fontSize: type.body,
    lineHeight: 24,
    textAlign: 'center',
  },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    padding: space.lg,
    gap: space.md,
  },
  row: {
    gap: space.xs,
  },
  rowLabel: {
    fontSize: type.caption,
  },
  rowValue: {
    fontSize: type.body,
  },
  photo: {
    width: '100%',
    height: 320,
    borderRadius: radius.card,
  },
  fileName: {
    fontSize: type.caption,
  },
  fileRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  fileChoice: {
    flex: 1,
  },
  section: {
    fontSize: type.body,
    fontWeight: '700',
    marginTop: space.sm,
  },
  primary: {
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: space.sm,
  },
  primaryLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  secondary: {
    borderRadius: radius.control,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  delete: {
    alignItems: 'center',
    paddingVertical: space.md,
  },
  deleteLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
