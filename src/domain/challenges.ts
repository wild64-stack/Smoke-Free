/**
 * Configurable smoke-free challenges backed by persisted UTC timestamps.
 * Challenges sit alongside the user's main smoke-free clock and never reset it.
 */

export type ChallengeStatus = 'active' | 'completed' | 'cancelled';

export interface SmokeFreeChallenge {
  id: number;
  title: string;
  durationMinutes: number;
  startedAt: string;
  targetEndAt: string;
  completedAt: string | null;
  status: ChallengeStatus;
  createdAt: string;
}

export interface StreakHistoryRecord {
  id: number;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  endReason: 'lapse' | 'plan_change';
  createdAt: string;
}

export interface ChallengePreset {
  label: string;
  minutes: number;
}

export const CHALLENGE_PRESETS: readonly ChallengePreset[] = [
  { label: '30 min', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '3 hours', minutes: 180 },
  { label: '6 hours', minutes: 360 },
  { label: '12 hours', minutes: 720 },
  { label: '24 hours', minutes: 1440 },
  { label: '3 days', minutes: 3 * 1440 },
  { label: '7 days', minutes: 7 * 1440 },
  { label: '14 days', minutes: 14 * 1440 },
  { label: '30 days', minutes: 30 * 1440 },
];

export const MIN_CHALLENGE_MINUTES = 5;
export const MAX_CHALLENGE_MINUTES = 365 * 24 * 60;

export function formatChallengeDuration(durationMinutes: number): string {
  const safe = Math.max(1, Math.round(durationMinutes));
  if (safe % 1440 === 0) {
    const days = safe / 1440;
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  if (safe >= 60 && safe % 60 === 0) {
    const hours = safe / 60;
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  if (safe >= 60) {
    const hours = Math.floor(safe / 60);
    const mins = safe % 60;
    return `${hours}h ${mins}m`;
  }
  return `${safe} min`;
}

export function validateChallengeDuration(
  minutes: number
): { valid: true; minutes: number; defaultTitle: string } | { valid: false; error: string } {
  if (!Number.isInteger(minutes) || minutes < MIN_CHALLENGE_MINUTES || minutes > MAX_CHALLENGE_MINUTES) {
    return {
      valid: false,
      error: 'Choose a duration between 5 minutes and 365 days.',
    };
  }
  return {
    valid: true,
    minutes,
    defaultTitle: `${formatChallengeDuration(minutes)} smoke-free challenge`,
  };
}

export interface ChallengeProgress {
  elapsedMs: number;
  remainingMs: number;
  ratio: number;
  isComplete: boolean;
  remainingLabel: string;
}

/**
 * Pure timestamp-based challenge progress.
 * Always accurate across app backgrounding, force-closing, and device restarts.
 */
export function computeChallengeProgress(
  challenge: SmokeFreeChallenge,
  now: Date = new Date()
): ChallengeProgress {
  const startMs = Date.parse(challenge.startedAt);
  const endMs = Date.parse(challenge.targetEndAt);
  const nowMs = now.getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return {
      elapsedMs: 0,
      remainingMs: 0,
      ratio: 1,
      isComplete: true,
      remainingLabel: 'Complete',
    };
  }

  const totalMs = endMs - startMs;
  const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - startMs));
  const remainingMs = Math.max(0, endMs - nowMs);
  const ratio = Math.min(1, Math.max(0, elapsedMs / totalMs));
  const isComplete = remainingMs === 0;

  return {
    elapsedMs,
    remainingMs,
    ratio,
    isComplete,
    remainingLabel: isComplete ? 'Challenge complete!' : formatRemainingMs(remainingMs),
  };
}

export function formatRemainingMs(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h left`;
  }
  if (hours > 0) {
    return `${hours}h ${mins}m left`;
  }
  if (mins > 0) {
    return `${mins}m ${String(secs).padStart(2, '0')}s left`;
  }
  return `${secs}s left`;
}
