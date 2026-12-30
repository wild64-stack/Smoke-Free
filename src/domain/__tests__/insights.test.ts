import type { DailyCheckin } from '@/domain/checkins';
import {
  buildUnifiedJournal,
  classifyTimeOfDay,
  computeCravingInsights,
} from '@/domain/insights';
import type { CravingLog, SmokeLog } from '@/domain/logs';

function makeCraving(id: number, overrides: Partial<CravingLog> = {}): CravingLog {
  const iso = new Date(2026, 11, 29, 19, id, 0).toISOString(); // 19:xx evening
  return {
    id,
    loggedAt: iso,
    dateKey: '2026-12-29',
    intensity: 3,
    trigger: 'Stress',
    copingStrategy: 'Guided breathing',
    resisted: true,
    durationSeconds: 300,
    targetDurationSeconds: 300,
    note: null,
    createdAt: iso,
    updatedAt: iso,
    ...overrides,
  };
}

describe('computeCravingInsights (data-sufficiency thresholds)', () => {
  it('suppresses insights when fewer than 3 cravings are recorded', () => {
    expect(computeCravingInsights([makeCraving(1), makeCraving(2)])).toEqual([]);
  });

  it('generates resistance rate, top trigger, time-of-day, and coping insights once thresholds are met', () => {
    const logs = [
      makeCraving(1, { trigger: 'Stress', copingStrategy: 'Guided breathing', resisted: true }),
      makeCraving(2, { trigger: 'Stress', copingStrategy: 'Guided breathing', resisted: true }),
      makeCraving(3, { trigger: 'Boredom', copingStrategy: 'Drinking water', resisted: true }),
      makeCraving(4, { trigger: 'Stress', copingStrategy: 'Guided breathing', resisted: true }),
      makeCraving(5, { trigger: 'After meals', copingStrategy: 'Taking a short walk', resisted: false }),
    ];

    const insights = computeCravingInsights(logs);
    expect(insights.find((i) => i.id === 'resistance_rate')?.body).toContain('4 of your 5');
    expect(insights.find((i) => i.id === 'top_trigger')?.body).toContain('Stress');
    expect(insights.find((i) => i.id === 'time_of_day')?.body).toContain('evening');
    expect(insights.find((i) => i.id === 'effective_coping')?.body).toContain('Guided breathing');
  });

  it('classifies time of day into morning, afternoon, evening, and night', () => {
    expect(classifyTimeOfDay(new Date(2026, 11, 29, 8, 0).toISOString())).toBe('morning');
    expect(classifyTimeOfDay(new Date(2026, 11, 29, 14, 0).toISOString())).toBe('afternoon');
    expect(classifyTimeOfDay(new Date(2026, 11, 29, 19, 0).toISOString())).toBe('evening');
    expect(classifyTimeOfDay(new Date(2026, 11, 29, 23, 0).toISOString())).toBe('night');
  });
});

describe('buildUnifiedJournal', () => {
  const checkin: DailyCheckin = {
    id: 1,
    dateKey: '2026-12-30',
    feeling: 'Strong',
    cravingManagement: 'Used breathing / SOS',
    todayGoal: 'Stay smoke-free',
    note: null,
    createdAt: '2026-12-30T08:00:00.000Z',
    updatedAt: '2026-12-30T08:00:00.000Z',
  };
  const craving = makeCraving(1, { loggedAt: '2026-12-30T10:00:00.000Z' });
  const smoke: SmokeLog = {
    id: 1,
    loggedAt: '2026-12-30T09:00:00.000Z',
    dateKey: '2026-12-30',
    count: 1,
    isLapse: false,
    trigger: null,
    note: null,
    createdAt: '2026-12-30T09:00:00.000Z',
    updatedAt: '2026-12-30T09:00:00.000Z',
  };

  it('merges newest-first and respects filters', () => {
    const all = buildUnifiedJournal([checkin], [craving], [smoke], 'all');
    expect(all.map((i) => i.kind)).toEqual(['craving', 'smoke', 'checkin']);
    expect(buildUnifiedJournal([checkin], [craving], [smoke], 'checkins')).toHaveLength(1);
    expect(buildUnifiedJournal([checkin], [craving], [smoke], 'cravings')).toHaveLength(1);
    expect(buildUnifiedJournal([checkin], [craving], [smoke], 'logs')).toHaveLength(1);
  });
});
