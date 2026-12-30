import {
  BREATHING_CYCLE_SECONDS,
  formatCountdown,
  getBreathingPhaseAt,
  validateQuitReason,
} from '@/domain/cravingSos';

describe('getBreathingPhaseAt', () => {
  it('cycles through inhale (4s), hold (4s), and exhale (6s)', () => {
    expect(BREATHING_CYCLE_SECONDS).toBe(14);

    expect(getBreathingPhaseAt(0)).toMatchObject({
      phase: { key: 'inhale' },
      secondsRemainingInPhase: 4,
    });
    expect(getBreathingPhaseAt(3)).toMatchObject({
      phase: { key: 'inhale' },
      secondsRemainingInPhase: 1,
    });
    expect(getBreathingPhaseAt(4)).toMatchObject({
      phase: { key: 'hold' },
      secondsRemainingInPhase: 4,
    });
    expect(getBreathingPhaseAt(8)).toMatchObject({
      phase: { key: 'exhale' },
      secondsRemainingInPhase: 6,
    });
    expect(getBreathingPhaseAt(14)).toMatchObject({
      phase: { key: 'inhale' },
      secondsRemainingInPhase: 4,
    });
  });
});

describe('formatCountdown', () => {
  it('formats seconds as MM:SS and clamps invalid values', () => {
    expect(formatCountdown(300)).toBe('05:00');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-5)).toBe('00:00');
    expect(formatCountdown(Number.NaN)).toBe('00:00');
  });
});

describe('validateQuitReason', () => {
  it('trims valid reasons and rejects empty or overly long reasons', () => {
    expect(validateQuitReason('  Breathe easier  ')).toEqual({
      valid: true,
      reason: 'Breathe easier',
    });
    expect(validateQuitReason('   ').valid).toBe(false);
    expect(validateQuitReason('a'.repeat(121)).valid).toBe(false);
  });
});
