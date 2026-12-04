import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { formatScheduledTime, isCompleteOn } from '../data/dates';
import { useTasks } from '../data/TaskProvider';
import type { Task } from '../data/types';
import { hapticComplete, hapticDelete } from '../haptics';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';
import { ConfirmDialog } from './ConfirmDialog';

const SWIPE_THRESHOLD = 96;

export function TaskRow({
  task,
  dateKey,
  onToggle,
  onOpen,
  dateLabel,
  overdue = false,
}: {
  task: Task;
  dateKey: string;
  onToggle: (id: string, dateKey: string) => void;
  onOpen: (id: string, dateKey: string) => void;
  dateLabel?: string;
  overdue?: boolean;
}) {
  const { colors } = useTheme();
  const { deleteServerTask } = useTasks();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const done = isCompleteOn(task, dateKey);
  const translateX = useSharedValue(0);
  const checkScale = useSharedValue(done ? 1 : 0.82);

  useEffect(() => {
    checkScale.value = withTiming(done ? 1 : 0.82, { duration: 180 });
  }, [checkScale, done]);

  const complete = () => {
    if (!done) {
      hapticComplete();
    }
    onToggle(task.id, dateKey);
  };

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX(16)
        .failOffsetY([-16, 16])
        .onUpdate((event) => {
          translateX.value = Math.max(0, event.translationX);
        })
        .onEnd((event) => {
          if (event.translationX > SWIPE_THRESHOLD && !done) {
            scheduleOnRN(complete);
          }
          translateX.value = withTiming(0);
        }),
    [complete, translateX],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));
  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  return (
    <>
      <GestureDetector gesture={pan}>
        <Animated.View entering={FadeInDown.duration(220)}>
          <Animated.View style={animatedStyle}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderLeftColor: overdue ? colors.danger : colors.border,
              },
            ]}>
            <Pressable
              onPress={() => complete()}
              style={styles.checkHit}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}>
              <Animated.View
                style={[
                  styles.check,
                  checkStyle,
                  {
                    borderColor: done ? colors.accent : colors.muted,
                    backgroundColor: done ? colors.accent : 'transparent',
                  },
                ]}>
                {done ? <View style={styles.tick} /> : null}
              </Animated.View>
            </Pressable>
            <Pressable onPress={() => onOpen(task.id, dateKey)} style={styles.body}>
              <Text
                style={[
                  styles.title,
                  { color: done ? colors.muted : colors.text },
                  done && styles.doneTitle,
                ]}>
                {task.title}
              </Text>
              {dateLabel ? (
                <Text style={[styles.meta, { color: overdue ? colors.danger : colors.muted }]}>
                  {dateLabel}
                </Text>
              ) : null}
              {task.scheduledTime || task.repeat !== 'none' ? (
                <Text style={[styles.meta, { color: colors.muted }]}>
                  {[
                    task.scheduledTime ? formatScheduledTime(task.scheduledTime) : '',
                    task.repeat === 'daily' ? 'Daily' : task.repeat === 'weekdays' ? 'Weekdays' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => setDeleteOpen(true)}
              style={styles.deleteHit}
              accessibilityRole="button"
              accessibilityLabel="Delete task">
              {Platform.OS === 'web' ? (
                <Text style={[styles.deleteMark, { color: colors.danger }]}>✕</Text>
              ) : (
                <SymbolView
                  name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                  size={18}
                  tintColor={colors.danger}
                />
              )}
            </Pressable>
          </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      <ConfirmDialog
        visible={deleteOpen}
        title="Delete this task?"
        message="This permanently deletes the task."
        confirmLabel="Delete"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          hapticDelete();
          deleteServerTask(task.id);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 64,
    borderRadius: radius.card,
    borderWidth: 1,
    paddingVertical: space.md,
    paddingRight: space.xs,
    paddingLeft: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteMark: {
    fontSize: 18,
    lineHeight: 18,
    fontWeight: '600',
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tick: {
    width: 8,
    height: 5,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#1C1A1B',
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  },
  body: {
    flex: 1,
    gap: space.xs,
  },
  title: {
    fontSize: type.body,
    fontWeight: '600',
  },
  doneTitle: {
    textDecorationLine: 'line-through',
  },
  meta: {
    fontSize: type.caption,
  },
});
