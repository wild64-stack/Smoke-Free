import type { CravingLog, SmokeLog } from '@/domain/logs';
import type { UserProfile } from '@/domain/profile';
import {
  computeDashboardStats,
  computeMilestoneState,
  formatMilestoneCountdown,
  resolveDashboardMode,
  resolveLevel,
  splitDurationMs,
} from '@/domain/stats';

const BASE_NOW = new Date('2026-12-29T15:30:00.000Z');

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    displayName: 'Tunde',
    quitMode: 'quit_now',
    baselineCigsPerDay: 10,
    cigsPerPack: 20,
    packPriceKobo: 200_000, // ₦2,000 per pack -> ₦100 per cigarette
    quitDate: '2026-12-26T15:30:00.000Z', // 3 days before BASE_NOW
    dailyTargetCigs: 0,
    createdAt: '2026-12-26T15:30:00.000Z',
    updatedAt: '2026-12-26T15:30:00.000Z',
    ...overrides,
  };
}

describe('splitDurationMs', () => {
  it('breaks milliseconds into days, hours, and minutes', () => {
    const ms = (2 * 24 * 60 + 5 * 60 + 17) * 60_000;
    expect(splitDurationMs(ms)).toEqual({
      days: 2,
      hours: 5,
      minutes: 17,
      totalMinutes: 2 * 24 * 60 + 5 * 60 + 17,
    });
    expect(splitDurationMs(-5000)).toEqual({ days: 0, hours: 0, minutes: 0, totalMinutes: 0 });
  });
});

describe('resolveLevel', () => {
  it('maps points to the 5 named levels', () => {
    expect(resolveLevel(0).name).toBe('Beginner');
    expect(resolveLevel(100).name).toBe('Challenger');
    expect(resolveLevel(350).name).toBe('Determined');
    expect(resolveLevel(700).name).toBe('Champion');
    expect(resolveLevel(2000).name).toBe('Smoke-Free Hero');
  });
});

describe('resolveDashboardMode & formatMilestoneCountdown', () => {
  it('maps quitMode to immediate, reduce, and maintenance', () => {
    expect(resolveDashboardMode('quit_now')).toBe('immediate');
    expect(resolveDashboardMode('reduce')).toBe('reduce');
    expect(resolveDashboardMode('already_quit')).toBe('maintenance');
  });

  it('formats milestone countdowns clearly', () => {
    expect(formatMilestoneCountdown(0)).toBe('Milestone reached');
    expect(formatMilestoneCountdown(45)).toBe('45m to go');
    expect(formatMilestoneCountdown(200)).toBe('3h 20m to go');
    expect(formatMilestoneCountdown(24 * 60 + 180)).toBe('1d 3h to go');
  });
});

describe('computeMilestoneState', () => {
  it('selects current and next milestone with bounded progress', () => {
    const atOneDay = computeMilestoneState(24 * 60);
    expect(atOneDay.currentMilestone?.id).toBe('24h');
    expect(atOneDay.nextMilestone?.id).toBe('3d');
    expect(atOneDay.milestoneProgress).toBe(0);

    const halfway = computeMilestoneState(48 * 60);
    expect(halfway.milestoneProgress).toBeCloseTo(0.5);
  });
});

describe('computeDashboardStats — Mode B (Smoke-Free)', () => {
  it('calculates smoke-free duration, cigarettes avoided, Naira saved, and weekly series', () => {
    const profile = makeProfile();
    const cravings: CravingLog[] = [
      {
        id: 1,
        loggedAt: '2026-12-28T10:00:00.000Z',
        dateKey: '2026-12-28',
        intensity: 4,
        trigger: 'Stress',
        copingStrategy: null,
        resisted: true,
        durationSeconds: 300,
        targetDurationSeconds: 300,
        note: null,
        createdAt: '2026-12-28T10:00:00.000Z',
        updatedAt: '2026-12-28T10:00:00.000Z',
      },
    ];

    const stats = computeDashboardStats(profile, [], cravings, BASE_NOW);
    expect(stats.mode).toBe('smoke_free');
    expect(stats.smokeFreeDuration.days).toBe(3);
    expect(stats.cigarettesAvoided).toBe(30); // 3 days * 10/day
    expect(stats.moneySavedKobo).toBe(300_000); // 30 * ₦100 = ₦3,000
    expect(stats.currentMilestone?.id).toBe('3d');
    expect(stats.nextMilestone?.id).toBe('7d');
    expect(stats.weeklySeries).toHaveLength(7);
    expect(stats.points).toBe(30 * 2 + 15 + 3 * 20); // 135 -> Challenger
    expect(stats.level.name).toBe('Challenger');
  });

  it('resets current smoke-free clock on a lapse while preserving lifetime avoided and savings', () => {
    const profile = makeProfile(); // quit 3 days ago
    const lapse: SmokeLog = {
      id: 1,
      loggedAt: '2026-12-29T13:30:00.000Z', // 2 hours ago
      dateKey: '2026-12-29',
      count: 1,
      isLapse: true,
      trigger: 'Stress',
      note: null,
      createdAt: '2026-12-29T13:30:00.000Z',
      updatedAt: '2026-12-29T13:30:00.000Z',
    };

    const stats = computeDashboardStats(profile, [lapse], [], BASE_NOW);
    expect(stats.smokeFreeDuration.days).toBe(0);
    expect(stats.smokeFreeDuration.hours).toBe(2);
    // Lifetime avoided is 30 - 1 = 29 (NOT wiped to 0!)
    expect(stats.cigarettesAvoided).toBe(29);
    expect(stats.moneySavedKobo).toBe(290_000);
  });
});

describe('computeDashboardStats — Mode A (Gradual Reduction)', () => {
  it('calculates daily allowance, smoked today, remaining, and over-allowance cleanly', () => {
    const profile = makeProfile({
      quitMode: 'reduce',
      baselineCigsPerDay: 12,
      dailyTargetCigs: 8,
      quitDate: '2027-01-29T00:00:00.000Z',
      createdAt: '2026-12-29T08:00:00.000Z',
    });

    const todayLogs: SmokeLog[] = [
      {
        id: 1,
        loggedAt: '2026-12-29T10:00:00.000Z',
        dateKey: '2026-12-29',
        count: 5,
        isLapse: false,
        trigger: 'Morning routine',
        note: null,
        createdAt: '2026-12-29T10:00:00.000Z',
        updatedAt: '2026-12-29T10:00:00.000Z',
      },
    ];

    const stats = computeDashboardStats(profile, todayLogs, [], BASE_NOW);
    expect(stats.mode).toBe('reduce');
    expect(stats.dailyAllowance).toBe(8);
    expect(stats.smokedToday).toBe(5);
    expect(stats.remainingAllowance).toBe(3);
    expect(stats.overAllowanceBy).toBe(0);
    expect(stats.dailyProgressRatio).toBeCloseTo(5 / 8);
    expect(stats.cigarettesAvoided).toBe(7); // 12 baseline - 5 smoked
  });
});
