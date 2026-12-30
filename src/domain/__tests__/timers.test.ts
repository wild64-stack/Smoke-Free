import {
  type SmokeFreeChallenge,
  computeChallengeProgress,
  formatChallengeDuration,
  validateChallengeDuration,
} from '@/domain/challenges';
import { TIME_MILESTONES, evaluateMilestones } from '@/domain/milestones';
import type { UserProfile } from '@/domain/profile';
import { computeDashboardStats } from '@/domain/stats';

describe('milestones', () => {
  it('includes all 12 core milestones from 30m through 90d', () => {
    const ids = TIME_MILESTONES.map((m) => m.id);
    for (const required of ['30m', '1h', '3h', '6h', '12h', '24h', '3d', '7d', '14d', '30d', '60d', '90d']) {
      expect(ids).toContain(required);
    }
  });

  it('detects newly reached milestones while excluding already persisted ones', () => {
    const res = evaluateMilestones(185, [{ milestoneId: '30m', reachedAt: '2026-12-29T00:00:00Z' }]);
    expect(res.currentMilestone?.id).toBe('3h');
    expect(res.nextMilestone?.id).toBe('6h');
    expect(res.newlyReachedIds).toEqual(['1h', '3h']);
    expect(res.countdownMinutes).toBe(175);
  });
});

describe('challenges (timestamp-persisted)', () => {
  it('validates duration bounds and formats labels', () => {
    expect(validateChallengeDuration(30).valid).toBe(true);
    expect(validateChallengeDuration(4).valid).toBe(false);
    expect(formatChallengeDuration(30)).toBe('30 min');
    expect(formatChallengeDuration(180)).toBe('3 hours');
    expect(formatChallengeDuration(3 * 1440)).toBe('3 days');
  });

  it('computes accurate progress across simulated app restarts using UTC timestamps', () => {
    const challenge: SmokeFreeChallenge = {
      id: 1,
      title: '1 hour smoke-free challenge',
      durationMinutes: 60,
      startedAt: '2026-12-30T10:00:00.000Z',
      targetEndAt: '2026-12-30T11:00:00.000Z',
      completedAt: null,
      status: 'active',
      createdAt: '2026-12-30T10:00:00.000Z',
    };

    const midpoint = computeChallengeProgress(challenge, new Date('2026-12-30T10:30:00.000Z'));
    expect(midpoint.ratio).toBeCloseTo(0.5);
    expect(midpoint.isComplete).toBe(false);
    expect(midpoint.remainingMs).toBe(30 * 60_000);

    const afterRestart = computeChallengeProgress(challenge, new Date('2026-12-30T11:05:00.000Z'));
    expect(afterRestart.ratio).toBe(1);
    expect(afterRestart.isComplete).toBe(true);
    expect(afterRestart.remainingMs).toBe(0);
  });

  it('uses streak_history to preserve longestStreakMinutes separately from current streak', () => {
    const profile: UserProfile = {
      displayName: 'Tunde',
      quitMode: 'already_quit',
      baselineCigsPerDay: 10,
      cigsPerPack: 20,
      packPriceKobo: 200_000,
      quitDate: '2026-12-20T00:00:00.000Z',
      dailyTargetCigs: 0,
      createdAt: '2026-12-20T00:00:00.000Z',
      updatedAt: '2026-12-20T00:00:00.000Z',
    };
    const now = new Date('2026-12-30T10:00:00.000Z');
    const lapse = {
      id: 1,
      loggedAt: '2026-12-30T08:00:00.000Z', // 2 hours ago
      dateKey: '2026-12-30',
      count: 1,
      isLapse: true,
      trigger: 'Stress',
      note: null,
      createdAt: '2026-12-30T08:00:00.000Z',
      updatedAt: '2026-12-30T08:00:00.000Z',
    };
    const history = [
      {
        id: 1,
        startedAt: '2026-12-20T00:00:00.000Z',
        endedAt: '2026-12-30T08:00:00.000Z',
        durationMinutes: 10 * 24 * 60,
        endReason: 'lapse' as const,
        createdAt: '2026-12-30T08:00:00.000Z',
      },
    ];

    const stats = computeDashboardStats(profile, [lapse], [], now, history);
    expect(stats.smokeFreeDuration.hours).toBe(2);
    expect(stats.overallSmokeFreeDuration.days).toBe(10);
    expect(stats.longestStreakMinutes).toBe(10 * 24 * 60);
  });
});
