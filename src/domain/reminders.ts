/**
 * Pure contextual local reminder planner with quiet hours & anti-spam cap.
 */
import type { UserProfile } from './profile';
import { type AppSettings, parseReminderTime } from './settings';
import type { DashboardStats } from './stats';

export const MAX_DAILY_NOTIFICATIONS = 2;

export const QUIET_HOURS_PRESETS = [
  { label: '21:00 – 07:00', start: '21:00', end: '07:00' },
  { label: '22:00 – 07:00', start: '22:00', end: '07:00' },
  { label: '23:00 – 08:00', start: '23:00', end: '08:00' },
] as const;

export interface PlannedNotification {
  kind: 'daily_checkin' | 'milestone_approaching';
  title: string;
  body: string;
  hour: number;
  minute: number;
}

/**
 * Checks whether (hour, minute) falls inside [startHHMM, endHHMM].
 * Properly handles overnight wrap-around ranges such as 22:00 to 07:00.
 */
export function isWithinQuietHours(
  hour: number,
  minute: number,
  startHHMM: string,
  endHHMM: string
): boolean {
  const start = parseReminderTime(startHHMM);
  const end = parseReminderTime(endHHMM);
  if (!start || !end) return false;

  const target = hour * 60 + minute;
  const startMin = start.hour * 60 + start.minute;
  const endMin = end.hour * 60 + end.minute;

  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return target >= startMin && target < endMin;
  }
  // Overnight wrap-around (e.g. 22:00 -> 07:00)
  return target >= startMin || target < endMin;
}

export function buildContextualCheckinBody(
  profile: UserProfile | null,
  stats: DashboardStats | null
): string {
  if (!profile || !stats) {
    return 'Take a calm moment to check your progress or log today’s update.';
  }

  const yesterday = stats.weeklySeries[stats.weeklySeries.length - 2];
  if (stats.mode === 'reduce' && yesterday) {
    return yesterday.metGoal
      ? 'You met your reduction target yesterday. Keep going today.'
      : 'Yesterday did not go as planned. Today is a fresh start — you can continue.';
  }

  if (stats.nextMilestone && stats.countdownToNextMilestoneMinutes <= 24 * 60) {
    return `Your ${stats.nextMilestone.label} smoke-free milestone is approaching. Ready for today’s check-in?`;
  }

  return 'Ready for today’s check-in? Take 60 seconds to set your focus for today.';
}

/**
 * Plans up to MAX_DAILY_NOTIFICATIONS (2) respectful local reminders,
 * strictly skipping any notification that falls inside quiet hours.
 */
export function planLocalNotifications(
  settings: AppSettings,
  profile: UserProfile | null,
  stats: DashboardStats | null
): PlannedNotification[] {
  if (settings.remindersEnabled !== 'true') return [];

  const planned: PlannedNotification[] = [];
  const mainTime = parseReminderTime(settings.reminderTime);

  if (
    mainTime &&
    !isWithinQuietHours(mainTime.hour, mainTime.minute, settings.quietHoursStart, settings.quietHoursEnd)
  ) {
    planned.push({
      kind: 'daily_checkin',
      title: 'SmokeFree daily check-in',
      body: buildContextualCheckinBody(profile, stats),
      hour: mainTime.hour,
      minute: mainTime.minute,
    });
  }

  return planned.slice(0, MAX_DAILY_NOTIFICATIONS);
}
