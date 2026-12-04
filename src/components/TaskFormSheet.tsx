import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { formatShortDate } from '../data/dates';
import type { Task, TaskDraft } from '../data/types';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

export function TaskFormSheet({
  visible,
  dateKey,
  task,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  dateKey: string;
  task?: Task | null;
  onClose: () => void;
  onSubmit: (draft: TaskDraft) => void | Promise<string | null | void>;
}) {
  const { colors } = useTheme();
  const [title, setTitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const wasVisible = useRef(false);
  const translateY = useSharedValue(480);

  useEffect(() => {
    if (!visible) {
      wasVisible.current = false;
      setFormError(null);
      setSaving(false);
      return;
    }
    if (wasVisible.current) {
      return;
    }
    wasVisible.current = true;
    setFormError(null);
    setTitle(task?.title ?? '');
    translateY.value = withTiming(0, { duration: 240 });
  }, [task, translateY, visible]);

  const close = () => {
    translateY.value = withTiming(480, { duration: 180 });
    onClose();
  };

  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (event.translationY > 120) {
        scheduleOnRN(close);
        return;
      }
      translateY.value = withTiming(0);
    });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  async function submit() {
    const trimmed = title.trim();
    if (!trimmed || saving) {
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const result = await onSubmit({
        title: trimmed,
        scheduledDate: task?.scheduledDate ?? dateKey,
        repeat: 'none',
      });
      if (typeof result === 'string' && result.trim()) {
        setFormError(result.trim());
        return;
      }
      close();
    } catch {
      setFormError('Could not reach the server.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={close} />
        <GestureDetector gesture={pan}>
          <Animated.View
            style={[
              styles.sheet,
              sheetStyle,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}>
            <View style={[styles.handle, { backgroundColor: colors.muted }]} />
            <Text style={[styles.heading, { color: colors.text }]}>
              {task ? 'Edit task' : 'Add a task'}
            </Text>
            <Text style={[styles.date, { color: colors.muted }]}>
              {formatShortDate(task?.scheduledDate ?? dateKey)}
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Task title"
              placeholderTextColor={colors.muted}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
              ]}
            />
            {formError ? (
              <Text style={[styles.formError, { color: colors.danger }]}>{formError}</Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                disabled={saving}
                onPress={close}
                style={({ pressed }) => [
                  styles.cancel,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    opacity: saving ? 0.5 : pressed ? 0.86 : 1,
                  },
                ]}>
                <Text style={[styles.cancelLabel, { color: colors.text }]}>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={saving || title.trim() === ''}
                onPress={() => {
                  void submit();
                }}
                style={({ pressed }) => [
                  styles.save,
                  {
                    backgroundColor:
                      saving || title.trim() === '' ? colors.border : colors.accent,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}>
                <Text style={[styles.saveLabel, { color: colors.onAccent }]}>
                  {saving ? 'Saving...' : task ? 'Save changes' : 'Add task'}
                </Text>
              </Pressable>
            </View>
          </Animated.View>
        </GestureDetector>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xxl,
    gap: space.md,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -6 },
    elevation: 8,
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  heading: {
    fontSize: type.title,
    fontWeight: '700',
  },
  date: {
    fontSize: type.caption,
    marginTop: -8,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    fontSize: type.body,
  },
  formError: {
    fontSize: type.body,
    lineHeight: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: space.sm,
  },
  cancel: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
  save: {
    flex: 1,
    borderRadius: radius.control,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveLabel: {
    fontSize: type.body,
    fontWeight: '700',
  },
});
