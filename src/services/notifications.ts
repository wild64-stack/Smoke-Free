import {
  AndroidImportance,
  type NotificationTriggerInput,
  SchedulableTriggerInputTypes,
  cancelAllScheduledNotificationsAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { parseReminderTime } from '@/domain/settings';

const CHANNEL_ID = 'daily-reminders';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export type ReminderSyncResult =
  | { scheduled: true }
  | { scheduled: false; reason: 'disabled' | 'permission_denied' | 'invalid_time' | 'unsupported' };

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Daily Check-In Reminders',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 150],
  });
}

export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await cancelAllScheduledNotificationsAsync();
}

/**
 * Synchronises the local daily check-in reminder with the user's preference.
 * Cancels previous reminders first so duplicate schedules never accumulate.
 */
export async function syncDailyReminder(
  enabled: boolean,
  reminderTime: string
): Promise<ReminderSyncResult> {
  if (Platform.OS === 'web') {
    return { scheduled: false, reason: 'unsupported' };
  }

  await cancelAllReminders();
  if (!enabled) {
    return { scheduled: false, reason: 'disabled' };
  }

  const parsed = parseReminderTime(reminderTime);
  if (!parsed) {
    return { scheduled: false, reason: 'invalid_time' };
  }

  const existing = await getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted') {
    const requested = await requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return { scheduled: false, reason: 'permission_denied' };
  }

  await ensureChannel();

  const trigger: NotificationTriggerInput =
    Platform.OS === 'android'
      ? {
          type: SchedulableTriggerInputTypes.DAILY,
          hour: parsed.hour,
          minute: parsed.minute,
          channelId: CHANNEL_ID,
        }
      : {
          type: SchedulableTriggerInputTypes.CALENDAR,
          hour: parsed.hour,
          minute: parsed.minute,
          repeats: true,
        };

  await scheduleNotificationAsync({
    content: {
      title: 'SmokeFree daily check-in',
      body: 'Take a calm moment to check your progress or log today’s update.',
    },
    trigger,
  });

  return { scheduled: true };
}
