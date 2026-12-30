/**
 * @jest-environment node
 */
import {
  listUnlockedAchievements,
  recordUnlockedAchievements,
} from '@/db/achievementsRepository';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const DAY1 = new Date('2026-12-28T10:00:00.000Z');
const DAY2 = new Date('2026-12-29T10:00:00.000Z');

describe('achievementsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('records unlocked badges idempotently without overwriting original timestamps', async () => {
    await recordUnlockedAchievements(db, ['first_step', 'day_one'], DAY1);
    await recordUnlockedAchievements(db, ['day_one', 'week_one'], DAY2);

    const all = await listUnlockedAchievements(db);
    expect(all).toHaveLength(3);
    expect(all.find((a) => a.badgeId === 'day_one')?.unlockedAt).toBe(DAY1.toISOString());
    expect(all.find((a) => a.badgeId === 'week_one')?.unlockedAt).toBe(DAY2.toISOString());
  });

  it('upgrades cleanly from v5 to v6', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 5));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await listUnlockedAchievements(upgradeDb)).toEqual([]);
    } finally {
      upgradeDb.close();
    }
  });
});
