/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import {
  ReductionTargetValidationError,
  listReductionTargetHistory,
  recordReductionTarget,
} from '@/db/reductionRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-30T10:00:00.000Z');

describe('reductionRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('records and lists reduction target history ordered newest first', async () => {
    await recordReductionTarget(db, '2026-12-20', 10, NOW);
    await recordReductionTarget(db, '2026-12-27', 7, NOW);

    const rows = await listReductionTargetHistory(db);
    expect(rows).toHaveLength(2);
    expect(rows[0].effectiveDateKey).toBe('2026-12-27');
    expect(rows[0].dailyTargetCigs).toBe(7);
  });

  it('rejects invalid dates and out-of-range targets', async () => {
    await expect(recordReductionTarget(db, '2026-02-30', 5, NOW)).rejects.toBeInstanceOf(
      ReductionTargetValidationError
    );
    await expect(recordReductionTarget(db, '2026-12-30', -1, NOW)).rejects.toBeInstanceOf(
      ReductionTargetValidationError
    );
    expect(await listReductionTargetHistory(db)).toHaveLength(0);
  });

  it('upgrades cleanly from v7 to v8', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 7));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await listReductionTargetHistory(upgradeDb)).toEqual([]);
    } finally {
      upgradeDb.close();
    }
  });
});
