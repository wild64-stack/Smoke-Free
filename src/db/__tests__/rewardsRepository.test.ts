/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import {
  awardRewardIfNew,
  getTotalLedgerPoints,
  listChallengeCompletions,
  listRewardLedger,
  recordChallengeCompletion,
} from '@/db/rewardsRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-30T10:00:00.000Z');

describe('rewardsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('prevents duplicate rewards for the same event_key and sums points accurately', async () => {
    const first = await awardRewardIfNew(
      db,
      { eventKey: 'craving_resisted:1', eventType: 'craving_resisted', title: 'Resisted craving', points: 20 },
      NOW
    );
    const duplicate = await awardRewardIfNew(
      db,
      { eventKey: 'craving_resisted:1', eventType: 'craving_resisted', title: 'Resisted craving', points: 20 },
      NOW
    );
    const second = await awardRewardIfNew(
      db,
      { eventKey: 'breathing_completed:1', eventType: 'breathing_completed', title: 'Breathing', points: 10 },
      NOW
    );

    expect(first.awarded).toBe(true);
    expect(duplicate.awarded).toBe(false);
    expect(second.awarded).toBe(true);
    expect(await getTotalLedgerPoints(db)).toBe(30);
    expect(await listRewardLedger(db)).toHaveLength(2);
  });

  it('deduplicates challenge completions per period_key', async () => {
    const a = await recordChallengeCompletion(db, '2026-12-30', 'daily_plan', NOW);
    const b = await recordChallengeCompletion(db, '2026-12-30', 'daily_plan', NOW);
    const c = await recordChallengeCompletion(db, '2026-W53', 'weekly_goal_days', NOW);

    expect(a.newlyCompleted).toBe(true);
    expect(b.newlyCompleted).toBe(false);
    expect(c.newlyCompleted).toBe(true);
    expect(await listChallengeCompletions(db)).toHaveLength(2);
  });

  it('upgrades cleanly from v9 to v10', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 9));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await getTotalLedgerPoints(upgradeDb)).toBe(0);
    } finally {
      upgradeDb.close();
    }
  });
});
