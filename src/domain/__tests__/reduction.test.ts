import { buildCalendarMonth } from '@/domain/analytics';
import type { SmokeLog } from '@/domain/logs';
import {
  type ReductionTargetRecord,
  buildSmokeLogFeedback,
  resolveTargetForDate,
} from '@/domain/reductionPlan';
import { buildWeeklySeries } from '@/domain/stats';

describe('resolveTargetForDate', () => {
  const history: ReductionTargetRecord[] = [
    { id: 1, effectiveDateKey: '2026-12-20', dailyTargetCigs: 10, createdAt: '2026-12-20T08:00:00Z' },
    { id: 2, effectiveDateKey: '2026-12-26', dailyTargetCigs: 6, createdAt: '2026-12-26T08:00:00Z' },
  ];

  it('picks the target active on each historical date and falls back before history starts', () => {
    expect(resolveTargetForDate('2026-12-18', history, 12)).toBe(12);
    expect(resolveTargetForDate('2026-12-22', history, 12)).toBe(10);
    expect(resolveTargetForDate('2026-12-26', history, 12)).toBe(6);
    expect(resolveTargetForDate('2026-12-30', history, 12)).toBe(6);
  });

  it('evaluates historical calendar and weekly days against their true past target', () => {
    const now = new Date(2026, 11, 29, 12, 0, 0);
    const logs: SmokeLog[] = [
      {
        id: 1,
        loggedAt: new Date(2026, 11, 24, 12, 0, 0).toISOString(),
        dateKey: '2026-12-24',
        count: 8, // Under 10/day target that applied on Dec 24, even though today's target is 6!
        isLapse: false,
        trigger: null,
        note: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ];
    const lookup = (dateKey: string) => resolveTargetForDate(dateKey, history, 6);
    const cal = buildCalendarMonth(logs, 6, now, lookup);
    expect(cal.days[23].status).toBe('goal'); // Dec 24 met its 10/day target

    const weekly = buildWeeklySeries(logs, 6, now, lookup);
    const dec24 = weekly.find((d) => d.dateKey === '2026-12-24');
    expect(dec24?.target).toBe(10);
    expect(dec24?.metGoal).toBe(true);
  });
});

describe('buildSmokeLogFeedback', () => {
  it('returns clear contextual messages for under, at, and over daily allowance', () => {
    expect(buildSmokeLogFeedback(1, 3, 6, true).message).toMatch(/3 remaining/);
    expect(buildSmokeLogFeedback(1, 6, 6, true).title).toMatch(/Reached today's allowance/);
    expect(buildSmokeLogFeedback(1, 8, 6, true).tone).toBe('gentle');
    expect(buildSmokeLogFeedback(1, 1, 0, false).title).toMatch(/Slip recorded/);
  });
});
