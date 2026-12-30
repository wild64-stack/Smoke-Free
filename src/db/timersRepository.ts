import {
  type ChallengeStatus,
  type SmokeFreeChallenge,
  type StreakHistoryRecord,
  validateChallengeDuration,
} from '@/domain/challenges';
import type { MilestoneRecord } from '@/domain/milestones';

import type { Database } from './types';

interface ChallengeRow {
  id: number;
  title: string;
  duration_minutes: number;
  started_at: string;
  target_end_at: string;
  completed_at: string | null;
  status: string;
  created_at: string;
}

interface StreakRow {
  id: number;
  started_at: string;
  ended_at: string;
  duration_minutes: number;
  end_reason: string;
  created_at: string;
}

interface MilestoneRow {
  milestone_id: string;
  reached_at: string;
}

export class ChallengeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChallengeValidationError';
  }
}

function mapChallenge(row: ChallengeRow): SmokeFreeChallenge {
  return {
    id: row.id,
    title: row.title,
    durationMinutes: row.duration_minutes,
    startedAt: row.started_at,
    targetEndAt: row.target_end_at,
    completedAt: row.completed_at,
    status: row.status as ChallengeStatus,
    createdAt: row.created_at,
  };
}

function mapStreak(row: StreakRow): StreakHistoryRecord {
  return {
    id: row.id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMinutes: row.duration_minutes,
    endReason: row.end_reason === 'plan_change' ? 'plan_change' : 'lapse',
    createdAt: row.created_at,
  };
}

export async function getActiveChallenge(db: Database): Promise<SmokeFreeChallenge | null> {
  const row = await db.getFirstAsync<ChallengeRow>(
    `SELECT * FROM smoke_free_challenges WHERE status = 'active' ORDER BY created_at DESC, id DESC LIMIT 1`,
    []
  );
  return row ? mapChallenge(row) : null;
}

export async function listCompletedChallenges(db: Database): Promise<SmokeFreeChallenge[]> {
  const rows = await db.getAllAsync<ChallengeRow>(
    `SELECT * FROM smoke_free_challenges WHERE status = 'completed' ORDER BY completed_at DESC, id DESC LIMIT 100`,
    []
  );
  return rows.map(mapChallenge);
}

/**
 * Starts a new active challenge atomically, cancelling any prior active challenge.
 * Persists UTC started_at and target_end_at timestamps for restart-safe timing.
 */
export async function startChallenge(
  db: Database,
  durationMinutes: number,
  customTitle?: string,
  now: Date = new Date()
): Promise<SmokeFreeChallenge> {
  const check = validateChallengeDuration(durationMinutes);
  if (!check.valid) throw new ChallengeValidationError(check.error);

  const title = customTitle?.trim() || check.defaultTitle;
  const startedAt = now.toISOString();
  const targetEndAt = new Date(now.getTime() + check.minutes * 60_000).toISOString();

  await db.execAsync('BEGIN IMMEDIATE;');
  let newId = 0;
  try {
    await db.runAsync(
      `UPDATE smoke_free_challenges SET status = 'cancelled' WHERE status = 'active'`,
      []
    );
    const result = await db.runAsync(
      `INSERT INTO smoke_free_challenges (
         title, duration_minutes, started_at, target_end_at, completed_at, status, created_at
       ) VALUES (?, ?, ?, ?, NULL, 'active', ?)`,
      [title, check.minutes, startedAt, targetEndAt, startedAt]
    );
    newId = result.lastInsertRowId;
    await db.execAsync('COMMIT;');
  } catch (error) {
    try {
      await db.execAsync('ROLLBACK;');
    } catch {
      // ignore rollback error
    }
    throw error;
  }

  const row = await db.getFirstAsync<ChallengeRow>(
    'SELECT * FROM smoke_free_challenges WHERE id = ?',
    [newId]
  );
  if (!row) throw new Error('Challenge was created but could not be reloaded');
  return mapChallenge(row);
}

export async function completeChallenge(
  db: Database,
  id: number,
  now: Date = new Date()
): Promise<SmokeFreeChallenge | null> {
  const result = await db.runAsync(
    `UPDATE smoke_free_challenges
     SET status = 'completed', completed_at = ?
     WHERE id = ? AND status = 'active'`,
    [now.toISOString(), id]
  );
  if (result.changes === 0) return null;
  const row = await db.getFirstAsync<ChallengeRow>(
    'SELECT * FROM smoke_free_challenges WHERE id = ?',
    [id]
  );
  return row ? mapChallenge(row) : null;
}

export async function cancelChallenge(db: Database, id: number): Promise<boolean> {
  const result = await db.runAsync(
    `UPDATE smoke_free_challenges SET status = 'cancelled' WHERE id = ? AND status = 'active'`,
    [id]
  );
  return result.changes > 0;
}

export async function listStreakHistory(db: Database): Promise<StreakHistoryRecord[]> {
  const rows = await db.getAllAsync<StreakRow>(
    'SELECT * FROM streak_history ORDER BY ended_at DESC, id DESC',
    []
  );
  return rows.map(mapStreak);
}

export async function archiveStreak(
  db: Database,
  startedAt: string,
  endedAt: string,
  durationMinutes: number,
  endReason: 'lapse' | 'plan_change',
  now: Date = new Date()
): Promise<StreakHistoryRecord> {
  const safeMin = Math.max(0, Math.floor(durationMinutes));
  const result = await db.runAsync(
    `INSERT INTO streak_history (started_at, ended_at, duration_minutes, end_reason, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [startedAt, endedAt, safeMin, endReason, now.toISOString()]
  );
  const row = await db.getFirstAsync<StreakRow>(
    'SELECT * FROM streak_history WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Streak history was saved but could not be reloaded');
  return mapStreak(row);
}

export async function listMilestoneRecords(db: Database): Promise<MilestoneRecord[]> {
  const rows = await db.getAllAsync<MilestoneRow>(
    'SELECT milestone_id, reached_at FROM milestone_records ORDER BY reached_at DESC',
    []
  );
  return rows.map((r) => ({ milestoneId: r.milestone_id, reachedAt: r.reached_at }));
}

export async function recordMilestones(
  db: Database,
  milestoneIds: readonly string[],
  now: Date = new Date()
): Promise<void> {
  if (milestoneIds.length === 0) return;
  const ts = now.toISOString();
  for (const id of milestoneIds) {
    await db.runAsync(
      'INSERT OR IGNORE INTO milestone_records (milestone_id, reached_at) VALUES (?, ?)',
      [id, ts]
    );
  }
}
