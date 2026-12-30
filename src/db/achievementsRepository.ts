import type { UnlockedAchievementRecord } from '@/domain/rewards';

import type { Database } from './types';

interface AchievementRow {
  badge_id: string;
  unlocked_at: string;
}

export async function listUnlockedAchievements(db: Database): Promise<UnlockedAchievementRecord[]> {
  const rows = await db.getAllAsync<AchievementRow>(
    'SELECT badge_id, unlocked_at FROM unlocked_achievements ORDER BY unlocked_at DESC',
    []
  );
  return rows.map((r) => ({ badgeId: r.badge_id, unlockedAt: r.unlocked_at }));
}

/**
 * Permanently records newly unlocked badge IDs.
 * Uses INSERT OR IGNORE so existing unlock timestamps are never overwritten or lost.
 */
export async function recordUnlockedAchievements(
  db: Database,
  badgeIds: readonly string[],
  now: Date = new Date()
): Promise<void> {
  if (badgeIds.length === 0) return;
  const ts = now.toISOString();
  for (const badgeId of badgeIds) {
    await db.runAsync(
      'INSERT OR IGNORE INTO unlocked_achievements (badge_id, unlocked_at) VALUES (?, ?)',
      [badgeId, ts]
    );
  }
}
