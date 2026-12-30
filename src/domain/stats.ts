/**
 * Pure dashboard & cessation statistics engine.
 * Zero React or SQLite imports — fully deterministic and unit-testable.
 */
import type { StreakHistoryRecord } from './challenges';
import type { CravingLog, SmokeLog } from './logs';
import { countResistedCravings, sumCigarettesForDate } from './logs';
import { TIME_MILESTONES, type TimeMilestone, evaluateMilestones } from './milestones';
import type { UserProfile } from './profile';
import { addDaysYMD, formatDateYMD } from './profile';

export { TIME_MILESTONES, type TimeMilestone };

export interface DurationParts {
  days: number;
  hours: number;
  minutes: number;
  totalMinutes: number;
}

export interface AchievementLevel {
  rank: number;
  name: 'Beginner' | 'Challenger' | 'Determined' | 'Champion' | 'Smoke-Free Hero';
  minPoints: number;
  nextPoints: number | null;
}

export const ACHIEVEMENT_LEVELS: readonly AchievementLevel[] = [
  { rank: 1, name: 'Beginner', minPoints: 0, nextPoints: 100 },
  { rank: 2, name: 'Challenger', minPoints: 100, nextPoints: 300 },
  { rank: 3, name: 'Determined', minPoints: 300, nextPoints: 700 },
  { rank: 4, name: 'Champion', minPoints: 700, nextPoints: 1500 },
  { rank: 5, name: 'Smoke-Free Hero', minPoints: 1500, nextPoints: null },
];

export interface DailyActivityPoint {
  dateKey: string;
  weekdayLabel: string;
  count: number;
  target: number;
  isToday: boolean;
  metGoal: boolean;
}

export type DashboardMode = 'immediate' | 'reduce' | 'maintenance';

export function resolveDashboardMode(quitMode: UserProfile['quitMode']): DashboardMode {
  if (quitMode === 'reduce') return 'reduce';
  if (quitMode === 'already_quit') return 'maintenance';
  return 'immediate';
}

/** Human-readable countdown to the next milestone (e.g. "3h 20m to go", "2d 4h to go"). */
export function formatMilestoneCountdown(minutesRemaining: number): string {
  const safe = Math.max(0, Math.ceil(Number.isFinite(minutesRemaining) ? minutesRemaining : 0));
  if (safe === 0) return 'Milestone reached';
  const days = Math.floor(safe / (24 * 60));
  const hours = Math.floor((safe % (24 * 60)) / 60);
  const mins = safe % 60;

  if (days > 0) {
    return hours > 0 ? `${days}d ${hours}h to go` : `${days}d to go`;
  }
  if (hours > 0) {
    return mins > 0 ? `${hours}h ${mins}m to go` : `${hours}h to go`;
  }
  return `${mins}m to go`;
}

export interface DashboardStats {
  mode: 'reduce' | 'smoke_free';
  dashboardMode: DashboardMode;
  /** Overall duration since original quitDate (never wiped by challenges or lapses). */
  overallSmokeFreeDuration: DurationParts;
  /** Current uninterrupted smoke-free streak duration. */
  smokeFreeDuration: DurationParts;
  longestStreakMinutes: number;
  currentMilestone: TimeMilestone | null;
  nextMilestone: TimeMilestone | null;
  countdownToNextMilestoneMinutes: number;
  /** 0..1 progress from previous milestone to next milestone. */
  milestoneProgress: number;
  healthHighlight: string;
  /** Gradual reduction daily metrics */
  dailyAllowance: number;
  smokedToday: number;
  remainingAllowance: number;
  overAllowanceBy: number;
  dailyProgressRatio: number;
  /** Lifetime non-punitive progress */
  cigarettesAvoided: number;
  moneySavedKobo: number;
  points: number;
  level: AchievementLevel;
  resistedCravings: number;
  weeklySeries: DailyActivityPoint[];
  dailyMotivation: string;
}

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const REDUCE_MOTIVATIONS = [
  'Every cigarette you skip is a real win for your body and your wallet.',
  'Pausing for five minutes before lighting up puts you back in the driver’s seat.',
  'Steady, honest reduction builds the confidence to quit completely.',
  'Notice which cigarettes you truly want versus the ones driven by habit.',
  'Progress is measured over weeks, not perfection in a single afternoon.',
] as const;

const SMOKE_FREE_MOTIVATIONS = [
  'Every smoke-free hour is your body quietly repairing and renewing itself.',
  'Cravings are temporary waves — you have already proven you can ride them out.',
  'Protect your streak one decision at a time; today is the only day you need to win.',
  'Remember why you started. Your future self is already thanking you.',
  'Choosing calm over a cigarette gets a little easier every time you practise it.',
] as const;

export function splitDurationMs(ms: number): DurationParts {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const totalMinutes = Math.floor(safeMs / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes, totalMinutes };
}

export function resolveLevel(points: number): AchievementLevel {
  const safe = Math.max(0, Math.floor(points));
  let current = ACHIEVEMENT_LEVELS[0];
  for (const level of ACHIEVEMENT_LEVELS) {
    if (safe >= level.minPoints) {
      current = level;
    }
  }
  return current;
}

export function computeMilestoneState(totalMinutes: number): {
  currentMilestone: TimeMilestone | null;
  nextMilestone: TimeMilestone | null;
  milestoneProgress: number;
  healthHighlight: string;
} {
  const evaluated = evaluateMilestones(totalMinutes);
  return {
    currentMilestone: evaluated.currentMilestone,
    nextMilestone: evaluated.nextMilestone,
    milestoneProgress: evaluated.milestoneProgress,
    healthHighlight: evaluated.healthHighlight,
  };
}

export function buildWeeklySeries(
  smokeLogs: readonly SmokeLog[],
  dailyTarget: number,
  now: Date,
  targetForDate?: (dateKey: string) => number
): DailyActivityPoint[] {
  const points: DailyActivityPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dateKey = addDaysYMD(now, offset);
    const [y, m, d] = dateKey.split('-').map(Number);
    const dayDate = new Date(y, m - 1, d);
    const count = sumCigarettesForDate(smokeLogs, dateKey);
    const dayTarget = targetForDate ? targetForDate(dateKey) : dailyTarget;
    points.push({
      dateKey,
      weekdayLabel: WEEKDAY_SHORT[dayDate.getDay()],
      count,
      target: dayTarget,
      isToday: offset === 0,
      metGoal: count <= dayTarget,
    });
  }
  return points;
}

function pickDailyMotivation(mode: 'reduce' | 'smoke_free', now: Date): string {
  const list = mode === 'reduce' ? REDUCE_MOTIVATIONS : SMOKE_FREE_MOTIVATIONS;
  const startOfYear = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
  return list[Math.abs(dayOfYear) % list.length];
}

export function computeDashboardStats(
  profile: UserProfile,
  smokeLogs: readonly SmokeLog[],
  cravingLogs: readonly CravingLog[],
  now: Date = new Date(),
  streakHistory: readonly StreakHistoryRecord[] = [],
  ledgerPoints = 0
): DashboardStats {
  const dashboardMode = resolveDashboardMode(profile.quitMode);
  const mode: 'reduce' | 'smoke_free' = dashboardMode === 'reduce' ? 'reduce' : 'smoke_free';
  const todayKey = formatDateYMD(now);
  const smokedToday = sumCigarettesForDate(smokeLogs, todayKey);
  const resistedCravings = countResistedCravings(cravingLogs);

  const quitTimeMs = new Date(profile.quitDate).getTime();
  const createdTimeMs = new Date(profile.createdAt).getTime();
  const safeQuitMs = Number.isNaN(quitTimeMs) ? now.getTime() : quitTimeMs;
  const safeCreatedMs = Number.isNaN(createdTimeMs) ? now.getTime() : createdTimeMs;

  // For smoke-free streak, latest lapse after quitDate resets the current live clock,
  // while lifetime avoided cigarettes, savings and points are preserved.
  let latestLapseMs = safeQuitMs;
  let totalSmokedSinceStart = 0;
  const baselineAnchorMs = mode === 'smoke_free' ? safeQuitMs : safeCreatedMs;

  for (const log of smokeLogs) {
    const logMs = new Date(log.loggedAt).getTime();
    if (!Number.isNaN(logMs) && logMs >= baselineAnchorMs && logMs <= now.getTime()) {
      totalSmokedSinceStart += log.count;
      if (mode === 'smoke_free' && log.isLapse && logMs > latestLapseMs) {
        latestLapseMs = logMs;
      }
    }
  }

  const overallSmokeFreeMs = mode === 'smoke_free' ? Math.max(0, now.getTime() - safeQuitMs) : 0;
  const overallSmokeFreeDuration = splitDurationMs(overallSmokeFreeMs);
  const currentSmokeFreeMs = mode === 'smoke_free' ? Math.max(0, now.getTime() - latestLapseMs) : 0;
  const smokeFreeDuration = splitDurationMs(currentSmokeFreeMs);
  const longestStreakMinutes = Math.max(
    smokeFreeDuration.totalMinutes,
    ...streakHistory.map((s) => s.durationMinutes)
  );
  const milestoneState = computeMilestoneState(smokeFreeDuration.totalMinutes);

  // Cigarettes avoided & estimated savings (kobo)
  let cigarettesAvoided = 0;
  if (mode === 'smoke_free') {
    const elapsedDays = Math.max(0, (now.getTime() - safeQuitMs) / 86_400_000);
    const expected = elapsedDays * profile.baselineCigsPerDay;
    cigarettesAvoided = Math.max(0, Math.floor(expected - totalSmokedSinceStart));
  } else {
    const elapsedDays = Math.max(1, Math.ceil((now.getTime() - safeCreatedMs) / 86_400_000));
    const expected = elapsedDays * profile.baselineCigsPerDay;
    cigarettesAvoided = Math.max(0, Math.floor(expected - totalSmokedSinceStart));
  }

  const moneySavedKobo =
    profile.cigsPerPack > 0
      ? Math.round((cigarettesAvoided / profile.cigsPerPack) * profile.packPriceKobo)
      : 0;

  // Gradual reduction daily metrics
  const dailyAllowance = mode === 'reduce' ? profile.dailyTargetCigs : 0;
  const remainingAllowance = Math.max(0, dailyAllowance - smokedToday);
  const overAllowanceBy = Math.max(0, smokedToday - dailyAllowance);
  const dailyProgressRatio =
    dailyAllowance > 0 ? Math.min(1, smokedToday / dailyAllowance) : smokedToday === 0 ? 0 : 1;

  // Weekly activity series
  const weeklySeries = buildWeeklySeries(smokeLogs, dailyAllowance, now);
  const goalDaysThisWeek = weeklySeries.filter((d) => d.metGoal).length;

  // Transparent, non-punitive points & level
  const smokeFreeFullDays =
    mode === 'smoke_free'
      ? Math.max(0, Math.floor((now.getTime() - safeQuitMs) / 86_400_000))
      : goalDaysThisWeek;
  const points =
    cigarettesAvoided * 2 +
    resistedCravings * 15 +
    smokeFreeFullDays * 20 +
    Math.max(0, Math.floor(ledgerPoints));
  const level = resolveLevel(points);

  const countdownToNextMilestoneMinutes = milestoneState.nextMilestone
    ? Math.max(0, milestoneState.nextMilestone.minutes - smokeFreeDuration.totalMinutes)
    : 0;

  return {
    mode,
    dashboardMode,
    overallSmokeFreeDuration,
    smokeFreeDuration,
    longestStreakMinutes,
    countdownToNextMilestoneMinutes,
    ...milestoneState,
    dailyAllowance,
    smokedToday,
    remainingAllowance,
    overAllowanceBy,
    dailyProgressRatio,
    cigarettesAvoided,
    moneySavedKobo,
    points,
    level,
    resistedCravings,
    weeklySeries,
    dailyMotivation: pickDailyMotivation(mode, now),
  };
}
