/**
 * @jest-environment node
 */
import { runMigrations } from '@/db/migrations';
import { InvalidSettingError, loadSettings, saveSetting } from '@/db/settingsRepository';
import { DEFAULT_SETTINGS, type ThemePreference } from '@/domain/settings';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

describe('settingsRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });
  afterEach(() => db.close());

  it('returns defaults (Nigeria / NGN / system theme / reminders off) on a fresh database', async () => {
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toEqual({
      themePreference: 'system',
      currency: 'NGN',
      country: 'NG',
      remindersEnabled: 'false',
      reminderTime: '09:00',
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      milestoneAlertsEnabled: 'true',
    });
  });

  it('saves and reloads a setting', async () => {
    await saveSetting(db, 'themePreference', 'dark');
    expect((await loadSettings(db)).themePreference).toBe('dark');
  });

  it('overwrites an existing value (upsert) without duplicating rows', async () => {
    await saveSetting(db, 'themePreference', 'dark', new Date('2026-01-01T00:00:00Z'));
    await saveSetting(db, 'themePreference', 'light', new Date('2026-01-02T00:00:00Z'));
    const rows = await db.getAllAsync<{ value: string; updated_at: string }>(
      'SELECT value, updated_at FROM settings WHERE key = ?',
      ['themePreference']
    );
    expect(rows).toEqual([{ value: 'light', updated_at: '2026-01-02T00:00:00.000Z' }]);
  });

  it('rejects invalid values and writes nothing', async () => {
    await expect(
      saveSetting(db, 'themePreference', 'neon' as ThemePreference)
    ).rejects.toBeInstanceOf(InvalidSettingError);
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM settings', []);
    expect(count?.n).toBe(0);
  });

  it('stores values safely via bound parameters (no SQL injection)', async () => {
    const malicious = "dark'); DROP TABLE settings; --";
    await expect(
      saveSetting(db, 'themePreference', malicious as ThemePreference)
    ).rejects.toBeInstanceOf(InvalidSettingError);
    // Table still exists and is usable.
    await saveSetting(db, 'themePreference', 'light');
    expect((await loadSettings(db)).themePreference).toBe('light');
  });

  it('ignores corrupted stored values and falls back to defaults', async () => {
    await db.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
      'themePreference',
      'corrupted',
      'x',
    ]);
    await db.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
      'unknownKey',
      'whatever',
      'x',
    ]);
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
  });
});
