/**
 * @jest-environment node
 */
import { listUnlockedAchievements } from '@/db/achievementsRepository';
import { listCravingLogs, listSmokeLogs } from '@/db/logsRepository';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, getSchemaVersion, runMigrations } from '@/db/migrations';
import { loadProfile } from '@/db/profileRepository';
import { listQuitReasons } from '@/db/reasonsRepository';
import { listSavingsGoals } from '@/db/savingsRepository';
import { loadSettings } from '@/db/settingsRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const T0 = '2026-12-29T10:00:00.000Z';

describe('Migration Integrity Matrix (v0..v6 -> v11)', () => {
  let db: TestDatabase;

  beforeEach(() => {
    db = createTestDatabase();
  });

  afterEach(() => db.close());

  it('upgrades an installed v1.0.0 (schema v6) database directly to v11 with zero data loss', async () => {
    // 1. Migrate to schema v6 (exact installed APK v1.0.0 schema)
    await runMigrations(db, MIGRATIONS.slice(0, 6));
    expect(await getSchemaVersion(db)).toBe(6);

    // 2. Populate realistic user data across all v1-v6 tables
    await db.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
      'themePreference',
      'dark',
      T0,
    ]);
    await db.runAsync(
      `INSERT INTO user_profile (id, display_name, quit_mode, baseline_cigs_per_day, cigs_per_pack, pack_price_kobo, quit_date, daily_target_cigs, created_at, updated_at)
       VALUES (1, 'Tunde', 'quit_now', 12, 20, 180000, ?, 0, ?, ?)`,
      [T0, T0, T0]
    );
    await db.runAsync(
      `INSERT INTO smoke_logs (logged_at, date_key, count, is_lapse, trigger, note, created_at, updated_at)
       VALUES (?, '2026-12-29', 1, 1, 'Stress', 'Tough commute', ?, ?)`,
      [T0, T0, T0]
    );
    await db.runAsync(
      `INSERT INTO craving_logs (logged_at, date_key, intensity, trigger, resisted, duration_seconds, note, created_at, updated_at)
       VALUES (?, '2026-12-29', 4, 'After meals', 1, 300, 'Drank water', ?, ?)`,
      [T0, T0, T0]
    );
    await db.runAsync(
      `INSERT INTO savings_goals (title, target_kobo, created_at, updated_at)
       VALUES ('Headphones', 4500000, ?, ?)`,
      [T0, T0]
    );
    await db.runAsync(`INSERT INTO quit_reasons (reason, created_at) VALUES ('My health', ?)`, [T0]);
    await db.runAsync(
      `INSERT INTO unlocked_achievements (badge_id, unlocked_at) VALUES ('first_step', ?)`,
      [T0]
    );

    // 3. Upgrade straight from v6 -> latest (v11)
    const finalVersion = await runMigrations(db);
    expect(finalVersion).toBe(LATEST_SCHEMA_VERSION);
    expect(finalVersion).toBe(11);

    // 4. Verify 100% of v6 user records survived intact
    expect((await loadSettings(db)).themePreference).toBe('dark');
    expect((await loadProfile(db))?.displayName).toBe('Tunde');
    expect(await listSmokeLogs(db)).toHaveLength(1);
    const cravings = await listCravingLogs(db);
    expect(cravings).toHaveLength(1);
    expect(cravings[0].copingStrategy).toBeNull();
    expect(await listSavingsGoals(db)).toHaveLength(1);
    expect(await listQuitReasons(db)).toHaveLength(1);
    expect(await listUnlockedAchievements(db)).toHaveLength(1);
  });

  it('supports incremental step-by-step upgrades from v1 through v11', async () => {
    for (let v = 1; v <= MIGRATIONS.length; v += 1) {
      const result = await runMigrations(db, MIGRATIONS.slice(0, v));
      expect(result).toBe(v);
    }
    expect(await getSchemaVersion(db)).toBe(11);
  });
});
