import {
  buildCalendarMonth,
  buildHealthTimeline,
  buildMonthlyTrend,
} from '@/domain/analytics';
import type { SmokeLog } from '@/domain/logs';
import type { UserProfile } from '@/domain/profile';
import { computeReductionPlan } from '@/domain/reductionPlan';
import {
  computeGoalProgress,
  computeSavingsBreakdown,
  validateSavingsGoalInput,
} from '@/domain/savings';

const NOW = new Date(2026, 11, 29, 12, 0, 0);

const PROFILE: UserProfile = {
  displayName: 'Tunde',
  quitMode: 'reduce',
  baselineCigsPerDay: 10,
  cigsPerPack: 20,
  packPriceKobo: 200_000, // ₦2,000
  quitDate: '2027-01-26T00:00:00.000Z', // 4 weeks ahead
  dailyTargetCigs: 8,
  createdAt: '2026-12-29T00:00:00.000Z',
  updatedAt: '2026-12-29T00:00:00.000Z',
};

describe('savings domain', () => {
  it('validates savings goals and converts Naira to kobo', () => {
    const ok = validateSavingsGoalInput({ title: '  Headphones  ', targetNaira: 45000 });
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.data.title).toBe('Headphones');
      expect(ok.data.targetKobo).toBe(4_500_000);
    }

    const bad = validateSavingsGoalInput({ title: '', targetNaira: 0 });
    expect(bad.valid).toBe(false);
  });

  it('computes weekly, monthly, and annual projections', () => {
    // 0.5 pack/day * ₦2,000 = ₦1,000/day = 100,000 kobo/day
    const b = computeSavingsBreakdown(PROFILE, 500_000);
    expect(b.totalSavedKobo).toBe(500_000);
    expect(b.weeklyProjectedKobo).toBe(700_000);
    expect(b.monthlyProjectedKobo).toBe(3_000_000);
    expect(b.annualProjectedKobo).toBe(36_500_000);
  });

  it('computes goal progress accurately and caps at 100%', () => {
    expect(computeGoalProgress(250_000, 1_000_000)).toEqual({
      ratio: 0.25,
      percent: 25,
      remainingKobo: 750_000,
      reached: false,
    });
    expect(computeGoalProgress(1_200_000, 1_000_000)).toEqual({
      ratio: 1,
      percent: 100,
      remainingKobo: 0,
      reached: true,
    });
  });
});

describe('reductionPlan', () => {
  it('steps down linearly from dailyTargetCigs to 0 on the final week', () => {
    const plan = computeReductionPlan(PROFILE, NOW);
    expect(plan.totalWeeks).toBe(4);
    expect(plan.steps[0].dailyTarget).toBe(8);
    expect(plan.steps[0].isCurrent).toBe(true);
    expect(plan.steps[plan.steps.length - 1].dailyTarget).toBe(0);
    expect(plan.steps[plan.steps.length - 1].isQuitWeek).toBe(true);
  });
});

describe('analytics', () => {
  const logs: SmokeLog[] = [
    {
      id: 1,
      loggedAt: NOW.toISOString(),
      dateKey: '2026-12-29',
      count: 3,
      isLapse: false,
      trigger: null,
      note: null,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    },
    {
      id: 2,
      loggedAt: new Date(2026, 11, 20, 12, 0, 0).toISOString(),
      dateKey: '2026-12-20',
      count: 9,
      isLapse: false,
      trigger: null,
      note: null,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    },
  ];

  it('builds 4 weekly trend buckets', () => {
    const buckets = buildMonthlyTrend(logs, NOW);
    expect(buckets).toHaveLength(4);
    expect(buckets[3].label).toBe('This wk');
    expect(buckets[3].totalCigarettes).toBe(3);
    expect(buckets[2].totalCigarettes).toBe(9);
  });

  it('builds a full month calendar with goal, over, and future states', () => {
    const cal = buildCalendarMonth(logs, 8, NOW);
    expect(cal.days).toHaveLength(31);
    expect(cal.days[19].status).toBe('over'); // Dec 20: 9 > 8
    expect(cal.days[28].status).toBe('goal'); // Dec 29: 3 <= 8
    expect(cal.days[28].isToday).toBe(true);
    expect(cal.days[30].status).toBe('future'); // Dec 31
  });

  it('builds the health recovery timeline with reached & partial progress', () => {
    const timeline = buildHealthTimeline(24 * 60); // 24 hours
    expect(timeline.find((t) => t.id === '20m')?.reached).toBe(true);
    expect(timeline.find((t) => t.id === '24h')?.reached).toBe(true);
    expect(timeline.find((t) => t.id === '48h')?.reached).toBe(false);
  });
});
