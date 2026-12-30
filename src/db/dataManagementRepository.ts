import { listUnlockedAchievements } from './achievementsRepository';
import { listCravingLogs, listSmokeLogs } from './logsRepository';
import { getSchemaVersion } from './migrations';
import { loadProfile } from './profileRepository';
import { listQuitReasons } from './reasonsRepository';
import { listSavingsGoals } from './savingsRepository';
import { loadSettings } from './settingsRepository';
import type { Database } from './types';

export interface SmokeFreeExportPayload {
  app: 'SmokeFree';
  exportedAt: string;
  schemaVersion: number;
  settings: Awaited<ReturnType<typeof loadSettings>>;
  profile: Awaited<ReturnType<typeof loadProfile>>;
  smokeLogs: Awaited<ReturnType<typeof listSmokeLogs>>;
  cravingLogs: Awaited<ReturnType<typeof listCravingLogs>>;
  savingsGoals: Awaited<ReturnType<typeof listSavingsGoals>>;
  quitReasons: Awaited<ReturnType<typeof listQuitReasons>>;
  unlockedAchievements: Awaited<ReturnType<typeof listUnlockedAchievements>>;
}

export async function exportAllUserData(
  db: Database,
  now: Date = new Date()
): Promise<SmokeFreeExportPayload> {
  const [
    schemaVersion,
    settings,
    profile,
    smokeLogs,
    cravingLogs,
    savingsGoals,
    quitReasons,
    unlockedAchievements,
  ] = await Promise.all([
    getSchemaVersion(db),
    loadSettings(db),
    loadProfile(db),
    listSmokeLogs(db, 10_000),
    listCravingLogs(db, 10_000),
    listSavingsGoals(db),
    listQuitReasons(db),
    listUnlockedAchievements(db),
  ]);

  return {
    app: 'SmokeFree',
    exportedAt: now.toISOString(),
    schemaVersion,
    settings,
    profile,
    smokeLogs,
    cravingLogs,
    savingsGoals,
    quitReasons,
    unlockedAchievements,
  };
}

/**
 * Deletes all user records atomically while preserving the database schema.
 */
export async function resetAllUserData(db: Database): Promise<void> {
  await db.execAsync('BEGIN IMMEDIATE;');
  try {
    await db.execAsync('DELETE FROM smoke_logs;');
    await db.execAsync('DELETE FROM craving_logs;');
    await db.execAsync('DELETE FROM savings_goals;');
    await db.execAsync('DELETE FROM quit_reasons;');
    await db.execAsync('DELETE FROM unlocked_achievements;');
    await db.execAsync('DELETE FROM user_profile;');
    await db.execAsync('DELETE FROM settings;');
    await db.execAsync('COMMIT;');
  } catch (error) {
    try {
      await db.execAsync('ROLLBACK;');
    } catch {
      // Ignore rollback errors
    }
    throw error;
  }
}
