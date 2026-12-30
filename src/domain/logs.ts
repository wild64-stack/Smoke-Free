/**
 * Behaviour logging domain: cigarettes, lapses and cravings.
 * Pure TypeScript with no React or database imports.
 */
import { formatDateYMD } from './profile';

export const COMMON_TRIGGERS = [
  'Stress',
  'Boredom',
  'Anxiety',
  'After meals',
  'Alcohol',
  'Social situations',
  'Work pressure',
  'Habit or routine',
  'Seeing someone smoke',
  'Other',
] as const;

export type CommonTrigger = (typeof COMMON_TRIGGERS)[number];

export const INTENSITY_LABELS: Record<number, string> = {
  1: 'Mild',
  2: 'Noticeable',
  3: 'Moderate',
  4: 'Strong',
  5: 'Intense',
};

export interface SmokeLog {
  id: number;
  loggedAt: string;
  /** Local YYYY-MM-DD key used for daily aggregation. */
  dateKey: string;
  count: number;
  /** True when recorded while on a smoke-free plan (never erases lifetime achievements). */
  isLapse: boolean;
  trigger: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SmokeLogInput {
  count: number;
  isLapse: boolean;
  loggedAt?: string;
  trigger?: string | null;
  note?: string | null;
}

export interface ValidatedSmokeLog {
  loggedAt: string;
  dateKey: string;
  count: number;
  isLapse: boolean;
  trigger: string | null;
  note: string | null;
}

export interface CravingLog {
  id: number;
  loggedAt: string;
  dateKey: string;
  intensity: number;
  trigger: string | null;
  copingStrategy: string | null;
  resisted: boolean;
  durationSeconds: number;
  targetDurationSeconds: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CravingLogInput {
  intensity: number;
  resisted: boolean;
  loggedAt?: string;
  trigger?: string | null;
  copingStrategy?: string | null;
  durationSeconds?: number;
  targetDurationSeconds?: number;
  note?: string | null;
}

export interface ValidatedCravingLog {
  loggedAt: string;
  dateKey: string;
  intensity: number;
  trigger: string | null;
  copingStrategy: string | null;
  resisted: boolean;
  durationSeconds: number;
  targetDurationSeconds: number;
  note: string | null;
}

export type LogValidationErrors = Partial<
  Record<'count' | 'intensity' | 'durationSeconds' | 'loggedAt' | 'trigger' | 'note', string>
>;

function parseTimestamp(raw: string | undefined, fallback: Date): { iso: string; dateKey: string } | null {
  const date = raw ? new Date(raw) : fallback;
  if (Number.isNaN(date.getTime())) return null;
  return { iso: date.toISOString(), dateKey: formatDateYMD(date) };
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateSmokeLogInput(
  input: SmokeLogInput,
  now: Date = new Date()
): { valid: true; data: ValidatedSmokeLog } | { valid: false; errors: LogValidationErrors } {
  const errors: LogValidationErrors = {};

  if (!Number.isInteger(input.count) || input.count < 1 || input.count > 50) {
    errors.count = 'Enter a whole number between 1 and 50.';
  }

  const parsedTime = parseTimestamp(input.loggedAt, now);
  if (!parsedTime) {
    errors.loggedAt = 'Invalid date or time.';
  }

  const trigger = normalizeOptionalText(input.trigger);
  if (trigger && trigger.length > 40) {
    errors.trigger = 'Trigger must be 40 characters or fewer.';
  }

  const note = normalizeOptionalText(input.note);
  if (note && note.length > 240) {
    errors.note = 'Note must be 240 characters or fewer.';
  }

  if (Object.keys(errors).length > 0 || !parsedTime) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      loggedAt: parsedTime.iso,
      dateKey: parsedTime.dateKey,
      count: input.count,
      isLapse: Boolean(input.isLapse),
      trigger,
      note,
    },
  };
}

export function validateCravingLogInput(
  input: CravingLogInput,
  now: Date = new Date()
): { valid: true; data: ValidatedCravingLog } | { valid: false; errors: LogValidationErrors } {
  const errors: LogValidationErrors = {};

  if (!Number.isInteger(input.intensity) || input.intensity < 1 || input.intensity > 5) {
    errors.intensity = 'Select an intensity between 1 and 5.';
  }

  const durationSeconds = input.durationSeconds ?? 0;
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 10_800) {
    errors.durationSeconds = 'Duration must be between 0 and 10800 seconds.';
  }

  const targetDurationSeconds = input.targetDurationSeconds ?? 0;
  if (
    !Number.isInteger(targetDurationSeconds) ||
    targetDurationSeconds < 0 ||
    targetDurationSeconds > 10_800
  ) {
    errors.durationSeconds = 'Target duration must be between 0 and 10800 seconds.';
  }

  const parsedTime = parseTimestamp(input.loggedAt, now);
  if (!parsedTime) {
    errors.loggedAt = 'Invalid date or time.';
  }

  const trigger = normalizeOptionalText(input.trigger);
  if (trigger && trigger.length > 40) {
    errors.trigger = 'Trigger must be 40 characters or fewer.';
  }

  const copingStrategy = normalizeOptionalText(input.copingStrategy);

  const note = normalizeOptionalText(input.note);
  if (note && note.length > 240) {
    errors.note = 'Note must be 240 characters or fewer.';
  }

  if (Object.keys(errors).length > 0 || !parsedTime) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      loggedAt: parsedTime.iso,
      dateKey: parsedTime.dateKey,
      intensity: input.intensity,
      trigger,
      copingStrategy: copingStrategy ? copingStrategy.slice(0, 60) : null,
      resisted: Boolean(input.resisted),
      durationSeconds,
      targetDurationSeconds,
      note,
    },
  };
}

export function sumCigarettesForDate(logs: readonly SmokeLog[], dateKey: string): number {
  let total = 0;
  for (const log of logs) {
    if (log.dateKey === dateKey) total += log.count;
  }
  return total;
}

export function countResistedCravings(logs: readonly CravingLog[]): number {
  let total = 0;
  for (const log of logs) {
    if (log.resisted) total += 1;
  }
  return total;
}

export function formatLogTimestamp(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const todayKey = formatDateYMD(now);
  const entryKey = formatDateYMD(date);
  const timeStr = date.toLocaleTimeString('en-NG', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (entryKey === todayKey) {
    return `Today, ${timeStr}`;
  }
  const dateStr = date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
  });
  return `${dateStr}, ${timeStr}`;
}
