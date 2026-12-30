import {
  type ActiveCravingSession,
  BREATHING_CYCLE_SECONDS,
  COPING_ACTIVITIES,
  RESISTANCE_DURATION_PRESETS,
  computeSessionElapsedSeconds,
  computeSessionRemainingSeconds,
  formatCountdown,
  getBreathingPhaseAt,
  validateCustomDurationMinutes,
  validateQuitReason,
} from '@/domain/cravingSos';
import { COMMON_TRIGGERS } from '@/domain/logs';

describe('Craving SOS taxonomy & presets', () => {
  it('provides all 10 triggers, 5 duration presets, and 8 coping activities', () => {
    expect(COMMON_TRIGGERS).toHaveLength(10);
    expect(RESISTANCE_DURATION_PRESETS.map((p) => p.minutes)).toEqual([5, 10, 15, 30, 60]);
    expect(COPING_ACTIVITIES).toHaveLength(8);
  });

  it('validates custom resistance durations between 1 and 180 minutes', () => {
    expect(validateCustomDurationMinutes(12)).toEqual({ valid: true, seconds: 720 });
    expect(validateCustomDurationMinutes(0).valid).toBe(false);
    expect(validateCustomDurationMinutes(200).valid).toBe(false);
  });
});

describe('persisted craving session timer math', () => {
  const baseSession: ActiveCravingSession = {
    intensity: 4,
    trigger: 'Stress',
    copingStrategy: 'Guided breathing',
    targetDurationSeconds: 900, // 15 min
    startedAt: '2026-12-30T10:00:00.000Z',
    pausedAt: null,
    accumulatedPausedSeconds: 0,
  };

  it('computes accurate elapsed and remaining seconds across app close/reopen', () => {
    const after5Min = new Date('2026-12-30T10:05:00.000Z');
    expect(computeSessionElapsedSeconds(baseSession, after5Min)).toBe(300);
    expect(computeSessionRemainingSeconds(baseSession, after5Min)).toBe(600);

    const after20Min = new Date('2026-12-30T10:20:00.000Z');
    expect(computeSessionRemainingSeconds(baseSession, after20Min)).toBe(0);
  });

  it('freezes elapsed time while paused and accounts for accumulated pauses on resume', () => {
    const paused: ActiveCravingSession = {
      ...baseSession,
      pausedAt: '2026-12-30T10:03:00.000Z',
    };
    // Even 10 minutes later, paused session stays at 180s elapsed
    expect(computeSessionElapsedSeconds(paused, new Date('2026-12-30T10:13:00.000Z'))).toBe(180);

    // Resumed after 2 minutes of pause (accumulated = 120s)
    const resumed: ActiveCravingSession = {
      ...baseSession,
      pausedAt: null,
      accumulatedPausedSeconds: 120,
    };
    expect(computeSessionElapsedSeconds(resumed, new Date('2026-12-30T10:06:00.000Z'))).toBe(240);
    expect(computeSessionRemainingSeconds(resumed, new Date('2026-12-30T10:06:00.000Z'))).toBe(660);
  });
});

describe('getBreathingPhaseAt & formatCountdown & validateQuitReason', () => {
  it('cycles through inhale (4s), hold (4s), and exhale (6s)', () => {
    expect(BREATHING_CYCLE_SECONDS).toBe(14);
    expect(getBreathingPhaseAt(0)).toMatchObject({ phase: { key: 'inhale' }, secondsRemainingInPhase: 4 });
    expect(getBreathingPhaseAt(4)).toMatchObject({ phase: { key: 'hold' }, secondsRemainingInPhase: 4 });
    expect(getBreathingPhaseAt(8)).toMatchObject({ phase: { key: 'exhale' }, secondsRemainingInPhase: 6 });
  });

  it('formats seconds as MM:SS and validates quit reasons', () => {
    expect(formatCountdown(300)).toBe('05:00');
    expect(formatCountdown(-5)).toBe('00:00');
    expect(validateQuitReason('  Breathe easier  ')).toEqual({ valid: true, reason: 'Breathe easier' });
    expect(validateQuitReason('   ').valid).toBe(false);
  });
});
