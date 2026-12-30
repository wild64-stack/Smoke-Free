import type { RewardLedgerEntry } from '@/domain/rewards';

import type { Database } from './types';

interface RewardLedgerRow {
  id: number;
  event_key: string;
  event_type: string;
  title: string;
  points: number;
  awarded_at: string;
}

interface ChallengeCompletionRow {
  id: number;
  period_key: string;
  challenge_id: string;
  completed_at: string;
}

export interface ChallengeCompletionRecord {
  id: number;
  periodKey: string;
  challengeId: string;
  completedAt: string;
}

export interface AwardRewardInput {
  eventKey: string;
  eventType: string;
  title: string;
  points: number;
}

/**
 * Awards points for a unique event_key using INSERT OR IGNORE.
 * Guarantees zero duplicate rewards even across reloads or retries.
 */
export async function awardRewardIfNew(
  db: Database,
  input: AwardRewardInput,
  now: Date = new Date()
): Promise<{ awarded: boolean }> {
  const key = input.eventKey.trim();
  const title = input.title.trim();
  if (!key || !title || !Number.isInteger(input.points) || input.points <= 0) {
    throw new Error('Invalid reward ledger entry');
  }

  const result = await db.runAsync(
    `INSERT OR IGNORE INTO reward_ledger (event_key, event_type, title, points, awarded_at)
     VALUES (?, ?, ?, ?, ?)`,
    [key, input.eventType.trim() || 'general', title, input.points, now.toISOString()]
  );

  return { awarded: result.changes > 0 };
}

export async function getTotalLedgerPoints(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COALESCE(SUM(points), 0) AS total FROM reward_ledger',
    []
  );
  return row?.total ?? 0;
}

export async function listRewardLedger(
  db: Database,
  limit = 50
): Promise<RewardLedgerEntry[]> {
  const rows = await db.getAllAsync<RewardLedgerRow>(
    'SELECT * FROM reward_ledger ORDER BY awarded_at DESC, id DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    eventKey: r.event_key,
    eventType: r.event_type,
    title: r.title,
    points: r.points,
    awardedAt: r.awarded_at,
  }));
}

export async function recordChallengeCompletion(
  db: Database,
  periodKey: string,
  challengeId: string,
  now: Date = new Date()
): Promise<{ newlyCompleted: boolean }> {
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO challenge_completions (period_key, challenge_id, completed_at)
     VALUES (?, ?, ?)`,
    [periodKey, challengeId, now.toISOString()]
  );
  return { newlyCompleted: result.changes > 0 };
}

export async function listChallengeCompletions(
  db: Database,
  limit = 100
): Promise<ChallengeCompletionRecord[]> {
  const rows = await db.getAllAsync<ChallengeCompletionRow>(
    'SELECT * FROM challenge_completions ORDER BY completed_at DESC, id DESC LIMIT ?',
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    periodKey: r.period_key,
    challengeId: r.challenge_id,
    completedAt: r.completed_at,
  }));
}
