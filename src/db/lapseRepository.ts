import { type SmokeLog, type SmokeLogInput, validateSmokeLogInput } from '@/domain/logs';

import { LogValidationError } from './logsRepository';
import type { Database } from './types';

interface SmokeLogRow {
  id: number;
  logged_at: string;
  date_key: string;
  count: number;
  is_lapse: number;
  trigger: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export function computeArchivedStreak(
  streakStartIso: string,
  lapseIso: string
): { durationMinutes: number; shouldArchive: boolean } {
  const startMs = Date.parse(streakStartIso);
  const endMs = Date.parse(lapseIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return { durationMinutes: 0, shouldArchive: false };
  }
  const durationMinutes = Math.floor((endMs - startMs) / 60_000);
  return { durationMinutes, shouldArchive: durationMinutes >= 1 };
}

export interface LapseTransactionResult {
  smokeLog: SmokeLog;
  archivedStreakMinutes: number;
}

/**
 * Atomically records a lapse, archives the completed smoke-free streak into
 * streak_history, and cancels any active short-term challenge.
 * NEVER deletes milestone_records, unlocked_achievements, reward_ledger, or savings.
 */
export async function recordLapseTransaction(
  db: Database,
  input: SmokeLogInput,
  currentStreakStartIso: string,
  now: Date = new Date()
): Promise<LapseTransactionResult> {
  const validation = validateSmokeLogInput({ ...input, isLapse: true }, now);
  if (!validation.valid) throw new LogValidationError(validation.errors);

  const { data } = validation;
  const ts = now.toISOString();
  const archived = computeArchivedStreak(currentStreakStartIso, data.loggedAt);

  await db.execAsync('BEGIN IMMEDIATE;');
  let insertedId = 0;
  try {
    const insertRes = await db.runAsync(
      `INSERT INTO smoke_logs (
         logged_at, date_key, count, is_lapse, trigger, note, created_at, updated_at
       ) VALUES (?, ?, ?, 1, ?, ?, ?, ?)`,
      [data.loggedAt, data.dateKey, data.count, data.trigger, data.note, ts, ts]
    );
    insertedId = insertRes.lastInsertRowId;

    if (archived.shouldArchive) {
      await db.runAsync(
        `INSERT INTO streak_history (started_at, ended_at, duration_minutes, end_reason, created_at)
         VALUES (?, ?, ?, 'lapse', ?)`,
        [currentStreakStartIso, data.loggedAt, archived.durationMinutes, ts]
      );
    }

    await db.runAsync(
      `UPDATE smoke_free_challenges SET status = 'cancelled' WHERE status = 'active'`,
      []
    );

    await db.execAsync('COMMIT;');
  } catch (error) {
    try {
      await db.execAsync('ROLLBACK;');
    } catch {
      // ignore rollback errors
    }
    throw error;
  }

  const row = await db.getFirstAsync<SmokeLogRow>(
    'SELECT * FROM smoke_logs WHERE id = ?',
    [insertedId]
  );
  if (!row) throw new Error('Lapse log was saved but could not be reloaded');

  return {
    smokeLog: {
      id: row.id,
      loggedAt: row.logged_at,
      dateKey: row.date_key,
      count: row.count,
      isLapse: row.is_lapse === 1,
      trigger: row.trigger,
      note: row.note,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    archivedStreakMinutes: archived.shouldArchive ? archived.durationMinutes : 0,
  };
}
