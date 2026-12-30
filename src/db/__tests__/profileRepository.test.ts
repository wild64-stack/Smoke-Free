/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import { ProfileValidationError, loadProfile, saveProfile } from '@/db/profileRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const NOW = new Date('2026-12-29T12:00:00.000Z');

describe('profileRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('returns null before onboarding is completed', async () => {
    expect(await loadProfile(db)).toBeNull();
  });

  it('saves and reloads a profile for gradual reduction', async () => {
    const saved = await saveProfile(
      db,
      {
        displayName: 'Ngozi',
        quitMode: 'reduce',
        baselineCigsPerDay: 12,
        cigsPerPack: 20,
        packPriceNaira: 1800,
        quitDate: '2027-01-29',
        dailyTargetCigs: 9,
      },
      NOW
    );

    expect(saved.displayName).toBe('Ngozi');
    expect(saved.quitMode).toBe('reduce');
    expect(saved.packPriceKobo).toBe(180000);
    expect(saved.dailyTargetCigs).toBe(9);
    expect(saved.createdAt).toBe(NOW.toISOString());

    const reloaded = await loadProfile(db);
    expect(reloaded).toEqual(saved);
  });

  it('updates the existing profile row in place and preserves createdAt', async () => {
    const created = await saveProfile(
      db,
      {
        displayName: 'Emeka',
        quitMode: 'quit_now',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 1500,
        quitDate: NOW.toISOString(),
      },
      NOW
    );

    const later = new Date('2026-12-30T09:00:00.000Z');
    const updated = await saveProfile(
      db,
      {
        displayName: 'Emeka O.',
        quitMode: 'already_quit',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 1600,
        quitDate: '2026-12-29',
      },
      later
    );

    expect(updated.displayName).toBe('Emeka O.');
    expect(updated.packPriceKobo).toBe(160000);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).toBe(later.toISOString());

    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM user_profile', []);
    expect(count?.n).toBe(1);
  });

  it('rejects invalid input and leaves the database untouched', async () => {
    await expect(
      saveProfile(
        db,
        {
          displayName: '',
          quitMode: 'quit_now',
          baselineCigsPerDay: 10,
          cigsPerPack: 20,
          packPriceNaira: -50,
          quitDate: NOW.toISOString(),
        },
        NOW
      )
    ).rejects.toBeInstanceOf(ProfileValidationError);

    expect(await loadProfile(db)).toBeNull();
  });

  it('upgrades cleanly from schema v1 to latest without losing settings', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 1));
      await upgradeDb.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
        'themePreference',
        'dark',
        NOW.toISOString(),
      ]);

      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);

      const setting = await upgradeDb.getFirstAsync<{ value: string }>(
        'SELECT value FROM settings WHERE key = ?',
        ['themePreference']
      );
      expect(setting?.value).toBe('dark');
      expect(await loadProfile(upgradeDb)).toBeNull();
    } finally {
      upgradeDb.close();
    }
  });
});
