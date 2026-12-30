/**
 * @jest-environment node
 */
import {
  LATEST_SCHEMA_VERSION,
  MIGRATIONS,
  type Migration,
  MigrationError,
  assertMigrationsAreValid,
  getSchemaVersion,
  runMigrations,
} from '@/db/migrations';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

describe('runMigrations', () => {
  let db: TestDatabase;

  beforeEach(() => {
    db = createTestDatabase();
  });
  afterEach(() => db.close());

  it('migrates a fresh database to the latest version', async () => {
    expect(await getSchemaVersion(db)).toBe(0);
    const version = await runMigrations(db);
    expect(version).toBe(LATEST_SCHEMA_VERSION);
    const table = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'settings'",
      []
    );
    expect(table?.name).toBe('settings');
  });

  it('is idempotent and does not re-run applied migrations', async () => {
    await runMigrations(db);
    await db.runAsync('INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)', [
      'themePreference',
      'dark',
      '2026-01-01T00:00:00.000Z',
    ]);
    await runMigrations(db);
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM settings WHERE key = ?',
      ['themePreference']
    );
    expect(row?.value).toBe('dark');
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
  });

  it('applies only pending migrations on upgrade', async () => {
    const v1Only = MIGRATIONS.slice(0, 1);
    await runMigrations(db, v1Only);
    const v2: Migration = {
      version: 2,
      description: 'test table',
      statements: ['CREATE TABLE upgrade_test (id INTEGER PRIMARY KEY);'],
    };
    const version = await runMigrations(db, [...v1Only, v2]);
    expect(version).toBe(2);
    const t = await db.getFirstAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE name = 'upgrade_test'",
      []
    );
    expect(t?.name).toBe('upgrade_test');
  });

  it('rolls back a failing migration and keeps the previous version', async () => {
    const broken: Migration[] = [
      ...MIGRATIONS.slice(0, 1),
      {
        version: 2,
        description: 'broken',
        statements: ['CREATE TABLE half_done (id INTEGER);', 'THIS IS NOT SQL;'],
      },
    ];
    await expect(runMigrations(db, broken)).rejects.toBeInstanceOf(MigrationError);
    expect(await getSchemaVersion(db)).toBe(1);
    const t = await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'half_done'", []);
    expect(t).toBeNull();
  });

  it('refuses to run when the database is newer than the app', async () => {
    await db.execAsync('PRAGMA user_version = 99;');
    await expect(runMigrations(db)).rejects.toThrow(/newer than this app supports/);
  });
});

describe('assertMigrationsAreValid', () => {
  it('accepts the shipped migrations', () => {
    expect(() => assertMigrationsAreValid(MIGRATIONS)).not.toThrow();
  });

  it('rejects gaps in version numbers', () => {
    expect(() =>
      assertMigrationsAreValid([
        { version: 1, description: 'a', statements: ['SELECT 1;'] },
        { version: 3, description: 'b', statements: ['SELECT 1;'] },
      ])
    ).toThrow(MigrationError);
  });

  it('rejects empty migrations', () => {
    expect(() =>
      assertMigrationsAreValid([{ version: 1, description: 'a', statements: [] }])
    ).toThrow(MigrationError);
  });
});
