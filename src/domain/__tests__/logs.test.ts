import {
  countResistedCravings,
  sumCigarettesForDate,
  validateCravingLogInput,
  validateSmokeLogInput,
} from '@/domain/logs';

const NOW = new Date(2026, 11, 29, 14, 30, 0);

describe('validateSmokeLogInput', () => {
  it('accepts valid smoke log and trims optional text', () => {
    const res = validateSmokeLogInput(
      {
        count: 2,
        isLapse: true,
        trigger: '  Stress  ',
        note: '  Long commute  ',
      },
      NOW
    );
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.count).toBe(2);
      expect(res.data.isLapse).toBe(true);
      expect(res.data.trigger).toBe('Stress');
      expect(res.data.note).toBe('Long commute');
      expect(res.data.dateKey).toBe('2026-12-29');
    }
  });

  it('rejects out-of-range counts and invalid timestamps', () => {
    const res = validateSmokeLogInput(
      {
        count: 0,
        isLapse: false,
        loggedAt: 'not-a-timestamp',
        note: 'a'.repeat(241),
      },
      NOW
    );
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.count).toBeDefined();
      expect(res.errors.loggedAt).toBeDefined();
      expect(res.errors.note).toBeDefined();
    }
  });
});

describe('validateCravingLogInput', () => {
  it('accepts valid craving log', () => {
    const res = validateCravingLogInput(
      {
        intensity: 4,
        resisted: true,
        trigger: 'After meal',
        durationSeconds: 300,
      },
      NOW
    );
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data.intensity).toBe(4);
      expect(res.data.resisted).toBe(true);
      expect(res.data.durationSeconds).toBe(300);
      expect(res.data.dateKey).toBe('2026-12-29');
    }
  });

  it('rejects intensity outside 1..5 and negative duration', () => {
    const res = validateCravingLogInput(
      {
        intensity: 6,
        resisted: false,
        durationSeconds: -10,
      },
      NOW
    );
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.intensity).toBeDefined();
      expect(res.errors.durationSeconds).toBeDefined();
    }
  });
});

describe('log aggregation helpers', () => {
  it('sums cigarettes only for the requested dateKey', () => {
    const total = sumCigarettesForDate(
      [
        {
          id: 1,
          loggedAt: NOW.toISOString(),
          dateKey: '2026-12-29',
          count: 2,
          isLapse: false,
          trigger: null,
          note: null,
          createdAt: NOW.toISOString(),
          updatedAt: NOW.toISOString(),
        },
        {
          id: 2,
          loggedAt: NOW.toISOString(),
          dateKey: '2026-12-29',
          count: 1,
          isLapse: true,
          trigger: null,
          note: null,
          createdAt: NOW.toISOString(),
          updatedAt: NOW.toISOString(),
        },
        {
          id: 3,
          loggedAt: NOW.toISOString(),
          dateKey: '2026-12-28',
          count: 5,
          isLapse: false,
          trigger: null,
          note: null,
          createdAt: NOW.toISOString(),
          updatedAt: NOW.toISOString(),
        },
      ],
      '2026-12-29'
    );
    expect(total).toBe(3);
  });

  it('counts resisted cravings', () => {
    const count = countResistedCravings([
      {
        id: 1,
        loggedAt: NOW.toISOString(),
        dateKey: '2026-12-29',
        intensity: 3,
        trigger: null,
        copingStrategy: null,
        resisted: true,
        durationSeconds: 0,
        targetDurationSeconds: 0,
        note: null,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
      {
        id: 2,
        loggedAt: NOW.toISOString(),
        dateKey: '2026-12-29',
        intensity: 5,
        trigger: null,
        copingStrategy: null,
        resisted: false,
        durationSeconds: 0,
        targetDurationSeconds: 0,
        note: null,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
      },
    ]);
    expect(count).toBe(1);
  });
});
