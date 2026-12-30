/**
 * @jest-environment node
 */
import {
  CheckinValidationError,
  getCheckinForDate,
  listDailyCheckins,
  upsertDailyCheckin,
} from '@/db/checkinsRepository';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const T0 = new Date('2026-12-30T08:00:00.000Z');
const T1 = new Date('2026-12-30T19:00:00.000Z');

describe('checkinsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('upserts a daily check-in and preserves createdAt on same-day edit', async () => {
    const created = await upsertDailyCheckin(
      db,
      {
        feeling: 'Hopeful',
        cravingManagement: 'No cravings today',
        todayGoal: 'Stay completely smoke-free',
      },
      '2026-12-30',
      T0
    );
    expect(created.feeling).toBe('Hopeful');

    const updated = await upsertDailyCheckin(
      db,
      {
        feeling: 'Strong',
        cravingManagement: 'Used breathing / SOS',
        todayGoal: 'Stay completely smoke-free',
        note: 'Rode out an evening urge',
      },
      '2026-12-30',
      T1
    );
    expect(updated.feeling).toBe('Strong');
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBe(T1.toISOString());
    expect(await listDailyCheckins(db)).toHaveLength(1);
  });

  it('rejects invalid input without writing rows', async () => {
    await expect(
      upsertDailyCheckin(db, { feeling: '', cravingManagement: '', todayGoal: '' }, '2026-12-30', T0)
    ).rejects.toBeInstanceOf(CheckinValidationError);
    expect(await getCheckinForDate(db, '2026-12-30')).toBeNull();
  });

  it('upgrades cleanly from v10 to v11', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 10));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await listDailyCheckins(upgradeDb)).toEqual([]);
    } finally {
      upgradeDb.close();
    }
  });
});
