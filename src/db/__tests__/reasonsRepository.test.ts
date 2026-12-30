/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import {
  QuitReasonValidationError,
  createQuitReason,
  deleteQuitReason,
  listQuitReasons,
} from '@/db/reasonsRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-29T12:00:00.000Z');

describe('reasonsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('creates, lists, and deletes personal quit reasons', async () => {
    const first = await createQuitReason(db, 'More energy in the mornings', NOW);
    const second = await createQuitReason(db, 'Save money for my family', NOW);

    const all = await listQuitReasons(db);
    expect(all.map((r) => r.id)).toEqual([second.id, first.id]);

    expect(await deleteQuitReason(db, first.id)).toBe(true);
    expect(await listQuitReasons(db)).toHaveLength(1);
  });

  it('rejects empty reasons without inserting rows', async () => {
    await expect(createQuitReason(db, '   ', NOW)).rejects.toBeInstanceOf(
      QuitReasonValidationError
    );
    expect(await listQuitReasons(db)).toHaveLength(0);
  });

  it('upgrades cleanly from v4 to v5', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 4));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await listQuitReasons(upgradeDb)).toEqual([]);
    } finally {
      upgradeDb.close();
    }
  });
});
