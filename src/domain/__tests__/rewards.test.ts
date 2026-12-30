import type { UserProfile } from '@/domain/profile';
import {
  buildDailyChallenges,
  computeLevelProgress,
  evaluateBadges,
} from '@/domain/rewards';
import { computeDashboardStats } from '@/domain/stats';

const NOW = new Date('2026-12-29T15:00:00.000Z');

const PROFILE: UserProfile = {
  displayName: 'Tunde',
  quitMode: 'quit_now',
  baselineCigsPerDay: 10,
  cigsPerPack: 20,
  packPriceKobo: 200_000,
  quitDate: '2026-12-21T15:00:00.000Z', // 8 days ago
  dailyTargetCigs: 0,
  createdAt: '2026-12-21T15:00:00.000Z',
  updatedAt: '2026-12-21T15:00:00.000Z',
};

describe('rewards domain', () => {
  it('unlocks eligible badges and reports newly unlocked IDs', () => {
    const stats = computeDashboardStats(PROFILE, [], [], NOW);
    const { badges, newlyUnlockedIds } = evaluateBadges(stats, [], NOW);

    expect(newlyUnlockedIds).toContain('first_step');
    expect(newlyUnlockedIds).toContain('avoided_10');
    expect(newlyUnlockedIds).toContain('saved_5000');
    expect(newlyUnlockedIds).toContain('day_one');
    expect(newlyUnlockedIds).toContain('week_one');
    expect(badges.find((b) => b.id === 'month_one')?.unlocked).toBe(false);
  });

  it('preserves previously unlocked lifetime badges even after a lapse resets the streak', () => {
    const statsAfterLapse = computeDashboardStats(
      PROFILE,
      [
        {
          id: 1,
          loggedAt: '2026-12-29T14:00:00.000Z', // 1 hour ago
          dateKey: '2026-12-29',
          count: 1,
          isLapse: true,
          trigger: 'Stress',
          note: null,
          createdAt: '2026-12-29T14:00:00.000Z',
          updatedAt: '2026-12-29T14:00:00.000Z',
        },
      ],
      [],
      NOW
    );

    // Streak is now 1 hour, so week_one is no longer newly eligible —
    // but because it was persisted before, it MUST remain unlocked!
    const persisted = [{ badgeId: 'week_one', unlockedAt: '2026-12-28T15:00:00.000Z' }];
    const { badges } = evaluateBadges(statsAfterLapse, persisted, NOW);
    expect(badges.find((b) => b.id === 'week_one')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'week_one')?.unlockedAt).toBe('2026-12-28T15:00:00.000Z');
  });

  it('computes level progress and daily challenges accurately', () => {
    const stats = computeDashboardStats(PROFILE, [], [], NOW);
    const lp = computeLevelProgress(stats);
    expect(lp.ratio).toBeGreaterThanOrEqual(0);
    expect(lp.ratio).toBeLessThanOrEqual(1);

    const challenges = buildDailyChallenges(stats, [], 2, NOW);
    expect(challenges.find((c) => c.id === 'daily_plan')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'daily_why')?.completed).toBe(true);
    expect(challenges.find((c) => c.id === 'daily_calm')?.completed).toBe(false);
  });
});
