/**
 * @jest-environment node
 */
import { recordUnlockedAchievements } from '@/db/achievementsRepository';
import { exportAllUserData, resetAllUserData } from '@/db/dataManagementRepository';
import { createCravingLog, createSmokeLog } from '@/db/logsRepository';
import { LATEST_SCHEMA_VERSION, getSchemaVersion, runMigrations } from '@/db/migrations';
import { saveProfile } from '@/db/profileRepository';
import { createQuitReason } from '@/db/reasonsRepository';
import { createSavingsGoal } from '@/db/savingsRepository';
import { saveSetting } from '@/db/settingsRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-29T12:00:00.000Z');

describe('dataManagementRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('exports all user data and resets all tables while keeping schema intact', async () => {
    await saveSetting(db, 'themePreference', 'dark', NOW);
    await saveSetting(db, 'remindersEnabled', 'true', NOW);
    await saveSetting(db, 'reminderTime', '08:00', NOW);
    await saveProfile(
      db,
      {
        displayName: 'Tunde',
        quitMode: 'quit_now',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 1500,
        quitDate: NOW.toISOString(),
      },
      NOW
    );
    await createSmokeLog(db, { count: 1, isLapse: true }, NOW);
    await createCravingLog(db, { intensity: 3, resisted: true }, NOW);
    await createSavingsGoal(db, { title: 'Books', targetNaira: 10000 }, NOW);
    await createQuitReason(db, 'Better stamina', NOW);
    await recordUnlockedAchievements(db, ['first_step'], NOW);

    const exported = await exportAllUserData(db, NOW);
    expect(exported.app).toBe('SmokeFree');
    expect(exported.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
    expect(exported.profile?.displayName).toBe('Tunde');
    expect(exported.settings.remindersEnabled).toBe('true');
    expect(exported.smokeLogs).toHaveLength(1);
    expect(exported.cravingLogs).toHaveLength(1);
    expect(exported.savingsGoals).toHaveLength(1);
    expect(exported.quitReasons).toHaveLength(1);
    expect(exported.unlockedAchievements).toHaveLength(1);

    await resetAllUserData(db);

    const afterReset = await exportAllUserData(db, NOW);
    expect(afterReset.profile).toBeNull();
    expect(afterReset.smokeLogs).toHaveLength(0);
    expect(afterReset.cravingLogs).toHaveLength(0);
    expect(afterReset.savingsGoals).toHaveLength(0);
    expect(afterReset.quitReasons).toHaveLength(0);
    expect(afterReset.unlockedAchievements).toHaveLength(0);
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
  });
});
