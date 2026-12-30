/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import {
  SavingsGoalValidationError,
  createSavingsGoal,
  deleteSavingsGoal,
  listSavingsGoals,
} from '@/db/savingsRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-29T12:00:00.000Z');

describe('savingsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('creates, lists, and deletes savings goals', async () => {
    const goal = await createSavingsGoal(
      db,
      { title: 'New phone', targetNaira: 150000 },
      NOW
    );
    expect(goal.title).toBe('New phone');
    expect(goal.targetKobo).toBe(15_000_000);

    const all = await listSavingsGoals(db);
    expect(all).toHaveLength(1);

    expect(await deleteSavingsGoal(db, goal.id)).toBe(true);
    expect(await listSavingsGoals(db)).toHaveLength(0);
  });

  it('rejects invalid goals without inserting rows', async () => {
    await expect(
      createSavingsGoal(db, { title: '', targetNaira: -100 }, NOW)
    ).rejects.toBeInstanceOf(SavingsGoalValidationError);

    expect(await listSavingsGoals(db)).toHaveLength(0);
  });

  it('upgrades cleanly from v3 to v4', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 3));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await listSavingsGoals(upgradeDb)).toEqual([]);
    } finally {
      upgradeDb.close();
    }
  });
});
