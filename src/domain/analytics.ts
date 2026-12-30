/**
 * Pure analytics helpers: 4-week consumption trend, monthly smoke-free calendar,
 * and educational health recovery timeline.
 */
import type { SmokeLog } from './logs';
import { sumCigarettesForDate } from './logs';
import { addDaysYMD, formatDateYMD } from './profile';
import { TIME_MILESTONES } from './stats';

export interface WeeklyTrendBucket {
  label: string;
  totalCigarettes: number;
  startDateKey: string;
  endDateKey: string;
}

export interface CalendarDayCell {
  dateKey: string;
  dayOfMonth: number;
  count: number;
  status: 'future' | 'goal' | 'over';
  isToday: boolean;
}

export interface HealthTimelineItem {
  id: string;
  label: string;
  healthNote: string;
  reached: boolean;
  progress: number;
}

/** Groups the last 28 days into 4 consecutive 7-day buckets (oldest → newest). */
export function buildMonthlyTrend(
  smokeLogs: readonly SmokeLog[],
  now: Date = new Date()
): WeeklyTrendBucket[] {
  const buckets: WeeklyTrendBucket[] = [];
  for (let weekIndex = 3; weekIndex >= 0; weekIndex -= 1) {
    const startOffset = -(weekIndex * 7 + 6);
    const endOffset = -(weekIndex * 7);
    let total = 0;
    for (let d = startOffset; d <= endOffset; d += 1) {
      total += sumCigarettesForDate(smokeLogs, addDaysYMD(now, d));
    }
    buckets.push({
      label: weekIndex === 0 ? 'This wk' : `${weekIndex}w ago`,
      totalCigarettes: total,
      startDateKey: addDaysYMD(now, startOffset),
      endDateKey: addDaysYMD(now, endOffset),
    });
  }
  return buckets;
}

/** Builds day cells for the current calendar month. */
export function buildCalendarMonth(
  smokeLogs: readonly SmokeLog[],
  dailyTarget: number,
  now: Date = new Date(),
  targetForDate?: (dateKey: string) => number
): { monthTitle: string; leadingBlanks: number; days: CalendarDayCell[] } {
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = formatDateYMD(now);

  const monthTitle = firstOfMonth.toLocaleDateString('en-NG', {
    month: 'long',
    year: 'numeric',
  });

  const days: CalendarDayCell[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const cellDate = new Date(year, month, day);
    const dateKey = formatDateYMD(cellDate);
    const count = sumCigarettesForDate(smokeLogs, dateKey);
    const dayTarget = targetForDate ? targetForDate(dateKey) : dailyTarget;
    const isFuture = dateKey > todayKey;
    const status: CalendarDayCell['status'] = isFuture
      ? 'future'
      : count <= dayTarget
        ? 'goal'
        : 'over';

    days.push({
      dateKey,
      dayOfMonth: day,
      count,
      status,
      isToday: dateKey === todayKey,
    });
  }

  return {
    monthTitle,
    leadingBlanks: firstOfMonth.getDay(), // 0 = Sunday
    days,
  };
}

export function buildHealthTimeline(totalSmokeFreeMinutes: number): HealthTimelineItem[] {
  const safeMin = Math.max(0, Number.isFinite(totalSmokeFreeMinutes) ? totalSmokeFreeMinutes : 0);
  return TIME_MILESTONES.map((milestone, index) => {
    const prevMin = index === 0 ? 0 : TIME_MILESTONES[index - 1].minutes;
    const reached = safeMin >= milestone.minutes;
    const progress = reached
      ? 1
      : safeMin <= prevMin
        ? 0
        : Math.min(1, (safeMin - prevMin) / Math.max(1, milestone.minutes - prevMin));

    return {
      id: milestone.id,
      label: milestone.label,
      healthNote: milestone.healthNote,
      reached,
      progress,
    };
  });
}
