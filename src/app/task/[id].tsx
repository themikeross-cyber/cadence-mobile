import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/EmptyState';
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
import { useTasks } from '../../data/TaskProvider';
import type { TaskDraft } from '../../data/types';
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
  const { ready, tasks, toggleComplete, updateTask, deleteTask, setTaskImage } = useTasks();
  const [loaded, setLoaded] = useState<{ title: string; scheduledDate: string } | null>(null);
  const [lookupDone, setLookupDone] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const localTask = tasks.find((item) => item.id === id) ?? null;
  const task =
    localTask ??
    (loaded
      ? tasks.find(
          (item) =>
            item.title === loaded.title &&
            loaded.scheduledDate !== '' &&
            item.scheduledDate === loaded.scheduledDate,
        ) ?? null
      : null);
  const dateKey =
    task && dateParam && occursOn(task, dateParam) ? dateParam : task?.scheduledDate;
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!taskId) {
      setLookupDone(true);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLookupDone(false);
    setLoaded(null);
    setImageUrl(null);

    async function loadTask() {
      try {
        const response = await apiFetch(`/tasks/${taskId}`, { signal: controller.signal });
        if (!active) {
          return;
        }
        if (!response.ok) {
          setLookupDone(true);
          return;
        }
        const body = (await response.json()) as unknown;
        if (!active) {
          return;
        }
        const next = readLoadedTask(body);
        if (next) {
          setLoaded({ title: next.title, scheduledDate: next.scheduledDate });
          if (next.imageUrl) {
            setImageUrl(next.imageUrl);
          }
        }
        setLookupDone(true);
      } catch (error) {
        if (!active || (error instanceof Error && error.name === 'AbortError')) {
          return;
        }
        setLookupDone(true);
      }
    }

    void loadTask();

    return () => {
      active = false;
      controller.abort();
    };
  }, [taskId]);

  function saveEdit(draft: TaskDraft) {
    if (!task) {
      return;
    }
    updateTask(task.id, draft);
  }

  function confirmDelete() {
    if (!task) {
      return;
    }
    hapticDelete();
    deleteTask(task.id);
    setDeleteOpen(false);
    router.back();
  }

  function rememberImage(next: string) {
    setImageUrl(next);
    if (task) {
      setTaskImage(task.id, next);
    }
  }

  const done = task && dateKey ? isCompleteOn(task, dateKey) : false;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: task || loaded ? 'Task' : ready && lookupDone ? 'Not found' : 'Task',
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerShadowVisible: false,
        }}
      />
      {!task && ready && lookupDone && !loaded ? (
        <EmptyState
          title="Task not found"
          message="It may have been deleted on this device."
          actionLabel="Go back"
          onAction={() => router.back()}
        />
      ) : !task && loaded && taskId ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{loaded.title}</Text>
          <TaskPhoto taskId={taskId} imageUrl={imageUrl} onUploaded={rememberImage} />
        </ScrollView>
      ) : task && dateKey ? (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{task.title}</Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            {task.notes?.trim() ? task.notes : 'No notes yet'}
          </Text>
          {taskId ? (
            <TaskPhoto taskId={taskId} imageUrl={imageUrl} onUploaded={rememberImage} />
          ) : null}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Row label="Time" value={formatScheduledTime(task.scheduledTime)} />
            <Row label="Repeat" value={repeatLabel(task.repeat, task.scheduledDate)} />
            <Row label="Status" value={done ? 'Completed' : 'Not completed'} />
          </View>
          <Text style={[styles.section, { color: colors.text }]}>Assigned days</Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            {upcomingDates(task).map(formatShortDate).join('  ·  ')}
          </Text>
          <Pressable
            onPress={() => {
              if (!done) {
                hapticComplete();
              }
              toggleComplete(task.id, dateKey);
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
      ) : null}

      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this task?"
        message={
          task?.repeat === 'none'
            ? 'This removes it from the selected day.'
            : 'This removes it from every day it repeats.'
        }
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
          <img src={imageUrl} alt="Task photo" style={webPhotoStyle} />
        ) : (
          <Image source={{ uri: imageUrl }} style={styles.photo} />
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

function readLoadedTask(body: unknown) {
  if (!body || typeof body !== 'object') {
    return null;
  }
  const raw = body as { title?: unknown; dueDate?: unknown; scheduledDate?: unknown; imageUrl?: unknown };
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) {
    return null;
  }
  const scheduledDate =
    typeof raw.dueDate === 'string' && raw.dueDate.length >= 10
      ? raw.dueDate.slice(0, 10)
      : typeof raw.scheduledDate === 'string'
        ? raw.scheduledDate
        : '';
  return { title, scheduledDate, imageUrl: readImageUrl(raw.imageUrl) };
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

const webPhotoStyle = {
  width: '100%',
  maxWidth: '100%',
  height: 200,
  maxHeight: 200,
  objectFit: 'cover' as const,
  objectPosition: 'center',
  borderRadius: radius.card,
  overflow: 'hidden',
  display: 'block',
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
  title: {
    fontSize: type.title,
    fontWeight: '700',
  },
  body: {
    fontSize: type.body,
    lineHeight: 24,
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
    height: 200,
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
