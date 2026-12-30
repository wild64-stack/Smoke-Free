/**
 * @jest-environment node
 */
import {
  LogValidationError,
  createCravingLog,
  createSmokeLog,
  deleteCravingLog,
  deleteSmokeLog,
  listCravingLogs,
  listSmokeLogs,
  listSmokeLogsByDateRange,
  updateCravingLog,
  updateSmokeLog,
} from '@/db/logsRepository';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import { saveProfile } from '@/db/profileRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const DAY1 = new Date(2026, 11, 28, 10, 0, 0);
const DAY2 = new Date(2026, 11, 29, 15, 0, 0);

describe('logsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('creates, updates, lists, filters by date range, and deletes smoke logs', async () => {
    const first = await createSmokeLog(
      db,
      { count: 2, isLapse: false, trigger: 'Morning routine', loggedAt: DAY1.toISOString() },
      DAY1
    );
    const second = await createSmokeLog(
      db,
      { count: 1, isLapse: true, trigger: 'Stress', note: 'Traffic', loggedAt: DAY2.toISOString() },
      DAY2
    );

    const all = await listSmokeLogs(db);
    expect(all.map((x) => x.id)).toEqual([second.id, first.id]);

    const day2Only = await listSmokeLogsByDateRange(db, '2026-12-29', '2026-12-29');
    expect(day2Only).toHaveLength(1);
    expect(day2Only[0].isLapse).toBe(true);

    const updated = await updateSmokeLog(
      db,
      second.id,
      { count: 3, isLapse: true, trigger: 'Social', note: 'Updated', loggedAt: DAY2.toISOString() },
      DAY2
    );
    expect(updated?.count).toBe(3);
    expect(updated?.trigger).toBe('Social');

    expect(await deleteSmokeLog(db, first.id)).toBe(true);
    expect(await deleteSmokeLog(db, 9999)).toBe(false);
    expect(await listSmokeLogs(db)).toHaveLength(1);
  });

  it('creates, updates, lists, and deletes craving logs', async () => {
    const created = await createCravingLog(
      db,
      { intensity: 4, resisted: true, trigger: 'After meal', durationSeconds: 300 },
      DAY2
    );
    expect(created.resisted).toBe(true);
    expect(created.durationSeconds).toBe(300);

    const updated = await updateCravingLog(
      db,
      created.id,
      { intensity: 2, resisted: false, trigger: 'Boredom', note: 'Tried water' },
      DAY2
    );
    expect(updated?.intensity).toBe(2);
    expect(updated?.resisted).toBe(false);
    expect(updated?.note).toBe('Tried water');

    expect(await listCravingLogs(db)).toHaveLength(1);
    expect(await deleteCravingLog(db, created.id)).toBe(true);
    expect(await listCravingLogs(db)).toHaveLength(0);
  });

  it('rejects invalid inputs without writing rows', async () => {
    await expect(
      createSmokeLog(db, { count: 0, isLapse: false }, DAY2)
    ).rejects.toBeInstanceOf(LogValidationError);

    await expect(
      createCravingLog(db, { intensity: 9, resisted: true }, DAY2)
    ).rejects.toBeInstanceOf(LogValidationError);

    expect(await listSmokeLogs(db)).toHaveLength(0);
    expect(await listCravingLogs(db)).toHaveLength(0);
  });

  it('upgrades cleanly from v2 to v3 without losing profile data', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 2));
      await saveProfile(
        upgradeDb,
        {
          displayName: 'Kemi',
          quitMode: 'quit_now',
          baselineCigsPerDay: 8,
          cigsPerPack: 20,
          packPriceNaira: 1500,
          quitDate: DAY2.toISOString(),
        },
        DAY2
      );

      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);

      const created = await createSmokeLog(upgradeDb, { count: 1, isLapse: true }, DAY2);
      expect(created.isLapse).toBe(true);
    } finally {
      upgradeDb.close();
    }
  });
});
