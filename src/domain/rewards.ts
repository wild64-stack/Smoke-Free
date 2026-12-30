/**
 * Gamification & lifetime achievement domain.
 * Once a badge is unlocked and persisted, a later lapse never removes it.
 */
import type { CravingLog } from './logs';
import { formatDateYMD } from './profile';
import type { DashboardStats } from './stats';

export type BadgeIcon =
  | 'sparkles-outline'
  | 'leaf-outline'
  | 'shield-checkmark-outline'
  | 'checkmark-done-outline'
  | 'flame-outline'
  | 'wallet-outline'
  | 'cash-outline'
  | 'sunny-outline'
  | 'calendar-outline'
  | 'trophy-outline';

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: BadgeIcon;
  isEligible: (stats: DashboardStats) => boolean;
}

export interface UnlockedAchievementRecord {
  badgeId: string;
  unlockedAt: string;
}

export interface EvaluatedBadge {
  id: string;
  title: string;
  description: string;
  icon: BadgeIcon;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface DailyChallenge {
  id: string;
  title: string;
  subtitle: string;
  completed: boolean;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  subtitle: string;
  current: number;
  target: number;
  completed: boolean;
}

export interface RewardLedgerEntry {
  id: number;
  eventKey: string;
  eventType: string;
  title: string;
  points: number;
  awardedAt: string;
}

export const REWARD_POINTS = {
  cravingResisted: 20,
  breathingCompleted: 10,
  dailyChallenge: 20,
  weeklyChallenge: 60,
  milestoneReached: 40,
  dailyCheckin: 15,
  honestDailyLog: 5,
  lapseRecovery: 20,
} as const;

export function pointsForSmokeFreeChallenge(durationMinutes: number): number {
  if (durationMinutes >= 24 * 60) return 100;
  if (durationMinutes >= 6 * 60) return 50;
  return 25;
}

/** Computes an ISO-8601 week key (e.g. "2026-W53") for weekly challenge deduplication. */
export function getISOWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Set up your personalised SmokeFree plan.',
    icon: 'sparkles-outline',
    isEligible: () => true,
  },
  {
    id: 'craving_rider',
    title: 'Urge Rider',
    description: 'Resisted your first craving.',
    icon: 'leaf-outline',
    isEligible: (s) => s.resistedCravings >= 1,
  },
  {
    id: 'craving_master',
    title: 'Steady Mind',
    description: 'Resisted 5 cravings with calm focus.',
    icon: 'shield-checkmark-outline',
    isEligible: (s) => s.resistedCravings >= 5,
  },
  {
    id: 'avoided_10',
    title: '10 Clear Choices',
    description: 'Avoided 10 cigarettes since starting.',
    icon: 'checkmark-done-outline',
    isEligible: (s) => s.cigarettesAvoided >= 10,
  },
  {
    id: 'avoided_100',
    title: 'Century Clear',
    description: 'Avoided 100 cigarettes since starting.',
    icon: 'flame-outline',
    isEligible: (s) => s.cigarettesAvoided >= 100,
  },
  {
    id: 'saved_5000',
    title: '₦5,000 Reclaimed',
    description: 'Saved an estimated ₦5,000 from cigarettes avoided.',
    icon: 'wallet-outline',
    isEligible: (s) => s.moneySavedKobo >= 500_000,
  },
  {
    id: 'saved_25000',
    title: '₦25,000 Reclaimed',
    description: 'Saved an estimated ₦25,000 from cigarettes avoided.',
    icon: 'cash-outline',
    isEligible: (s) => s.moneySavedKobo >= 2_500_000,
  },
  {
    id: 'day_one',
    title: '24 Hours Strong',
    description: 'Completed 24 smoke-free hours.',
    icon: 'sunny-outline',
    isEligible: (s) => s.mode === 'smoke_free' && s.smokeFreeDuration.totalMinutes >= 24 * 60,
  },
  {
    id: 'week_one',
    title: 'One Full Week',
    description: 'Completed 7 smoke-free days.',
    icon: 'calendar-outline',
    isEligible: (s) => s.mode === 'smoke_free' && s.smokeFreeDuration.days >= 7,
  },
  {
    id: 'month_one',
    title: 'One Month Clear',
    description: 'Completed 30 smoke-free days.',
    icon: 'trophy-outline',
    isEligible: (s) => s.mode === 'smoke_free' && s.smokeFreeDuration.days >= 30,
  },
];

/**
 * Evaluates all badges by combining already-persisted lifetime unlocks with
 * newly eligible badges. Returns both the full badge list and any newly earned IDs.
 */
export function evaluateBadges(
  stats: DashboardStats,
  persisted: readonly UnlockedAchievementRecord[],
  now: Date = new Date()
): { badges: EvaluatedBadge[]; newlyUnlockedIds: string[] } {
  const persistedMap = new Map(persisted.map((r) => [r.badgeId, r.unlockedAt]));
  const newlyUnlockedIds: string[] = [];
  const nowIso = now.toISOString();

  const badges: EvaluatedBadge[] = BADGE_DEFINITIONS.map((def) => {
    const existingUnlock = persistedMap.get(def.id);
    if (existingUnlock) {
      return {
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        unlocked: true,
        unlockedAt: existingUnlock,
      };
    }

    if (def.isEligible(stats)) {
      newlyUnlockedIds.push(def.id);
      return {
        id: def.id,
        title: def.title,
        description: def.description,
        icon: def.icon,
        unlocked: true,
        unlockedAt: nowIso,
      };
    }

    return {
      id: def.id,
      title: def.title,
      description: def.description,
      icon: def.icon,
      unlocked: false,
      unlockedAt: null,
    };
  });

  return { badges, newlyUnlockedIds };
}

export function computeLevelProgress(stats: DashboardStats): {
  ratio: number;
  pointsToNext: number | null;
} {
  const { level, points } = stats;
  if (level.nextPoints === null) {
    return { ratio: 1, pointsToNext: null };
  }
  const span = Math.max(1, level.nextPoints - level.minPoints);
  const ratio = Math.min(1, Math.max(0, (points - level.minPoints) / span));
  return {
    ratio,
    pointsToNext: Math.max(0, level.nextPoints - points),
  };
}

export function buildDailyChallenges(
  stats: DashboardStats,
  cravingLogs: readonly CravingLog[],
  reasonsCount: number,
  now: Date = new Date()
): DailyChallenge[] {
  const todayKey = formatDateYMD(now);
  const resistedToday = cravingLogs.some((c) => c.dateKey === todayKey && c.resisted);

  return [
    {
      id: 'daily_plan',
      title: stats.mode === 'reduce' ? 'Stay within today’s allowance' : 'Keep today smoke-free',
      subtitle:
        stats.mode === 'reduce'
          ? `${stats.smokedToday} of ${stats.dailyAllowance} logged today`
          : stats.smokedToday === 0
            ? 'Clear so far today'
            : 'Tomorrow is another fresh day',
      completed: stats.mode === 'reduce' ? stats.overAllowanceBy === 0 : stats.smokedToday === 0,
    },
    {
      id: 'daily_calm',
      title: 'Ride out a craving mindfully',
      subtitle: resistedToday
        ? 'Completed today via Craving SOS or logging'
        : 'Use Craving SOS whenever an urge appears',
      completed: resistedToday,
    },
    {
      id: 'daily_why',
      title: 'Anchor your personal reason',
      subtitle:
        reasonsCount > 0
          ? `${reasonsCount} personal reason${reasonsCount === 1 ? '' : 's'} saved in Craving SOS`
          : 'Add one reason to quit in the Craving SOS tab',
      completed: reasonsCount > 0,
    },
  ];
}

export function buildWeeklyChallenges(
  stats: DashboardStats,
  cravingLogs: readonly CravingLog[],
  completedSmokeFreeChallenges: number,
  now: Date = new Date()
): WeeklyChallenge[] {
  const weekKey = getISOWeekKey(now);
  const goalDays = stats.weeklySeries.filter((d) => d.metGoal).length;
  const resistedThisWeek = cravingLogs.filter(
    (c) => c.resisted && getISOWeekKey(new Date(c.loggedAt)) === weekKey
  ).length;

  return [
    {
      id: 'weekly_goal_days',
      title: stats.mode === 'reduce' ? 'Meet your allowance 5 days' : 'Stay smoke-free 5 days',
      subtitle: `${Math.min(goalDays, 5)} of 5 days on track in the last 7 days`,
      current: Math.min(goalDays, 5),
      target: 5,
      completed: goalDays >= 5,
    },
    {
      id: 'weekly_cravings',
      title: 'Ride out 3 cravings this week',
      subtitle: `${Math.min(resistedThisWeek, 3)} of 3 cravings resisted`,
      current: Math.min(resistedThisWeek, 3),
      target: 3,
      completed: resistedThisWeek >= 3,
    },
    {
      id: 'weekly_challenge',
      title: 'Finish a smoke-free challenge',
      subtitle:
        completedSmokeFreeChallenges > 0
          ? `${completedSmokeFreeChallenges} challenge${completedSmokeFreeChallenges === 1 ? '' : 's'} completed`
          : 'Start any timed challenge from Home or Activities',
      current: Math.min(completedSmokeFreeChallenges, 1),
      target: 1,
      completed: completedSmokeFreeChallenges >= 1,
    },
  ];
}
