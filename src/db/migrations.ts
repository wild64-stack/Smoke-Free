import type { Database } from './types';

/**
 * Versioned, append-only schema migrations.
 *
 * RULES:
 * - Never edit or reorder a migration that has shipped. Add a new one instead.
 * - Versions must be consecutive integers starting at 1.
 * - Each migration runs inside its own transaction together with the
 *   `PRAGMA user_version` bump, so a failure leaves the database unchanged.
 */
export interface Migration {
  version: number;
  description: string;
  statements: readonly string[];
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    description: 'Create key/value settings table',
    statements: [
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 2,
    description: 'Create user_profile table for onboarding and cessation preferences',
    statements: [
      `CREATE TABLE IF NOT EXISTS user_profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        display_name TEXT NOT NULL,
        quit_mode TEXT NOT NULL,
        baseline_cigs_per_day INTEGER NOT NULL,
        cigs_per_pack INTEGER NOT NULL,
        pack_price_kobo INTEGER NOT NULL,
        quit_date TEXT NOT NULL,
        daily_target_cigs INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 3,
    description: 'Create smoke_logs and craving_logs tables',
    statements: [
      `CREATE TABLE IF NOT EXISTS smoke_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        logged_at TEXT NOT NULL,
        date_key TEXT NOT NULL,
        count INTEGER NOT NULL CHECK (count >= 1 AND count <= 100),
        is_lapse INTEGER NOT NULL DEFAULT 0 CHECK (is_lapse IN (0, 1)),
        trigger TEXT,
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_smoke_logs_date_key
        ON smoke_logs (date_key, logged_at DESC);`,
      `CREATE TABLE IF NOT EXISTS craving_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        logged_at TEXT NOT NULL,
        date_key TEXT NOT NULL,
        intensity INTEGER NOT NULL CHECK (intensity >= 1 AND intensity <= 5),
        trigger TEXT,
        resisted INTEGER NOT NULL CHECK (resisted IN (0, 1)),
        duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_craving_logs_date_key
        ON craving_logs (date_key, logged_at DESC);`,
    ],
  },
  {
    version: 4,
    description: 'Create savings_goals table for personal financial goals',
    statements: [
      `CREATE TABLE IF NOT EXISTS savings_goals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        target_kobo INTEGER NOT NULL CHECK (target_kobo > 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 5,
    description: 'Create quit_reasons table for personal motivation reminders',
    statements: [
      `CREATE TABLE IF NOT EXISTS quit_reasons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 6,
    description: 'Create unlocked_achievements table to permanently preserve lifetime badges',
    statements: [
      `CREATE TABLE IF NOT EXISTS unlocked_achievements (
        badge_id TEXT PRIMARY KEY NOT NULL,
        unlocked_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 7,
    description: 'Create smoke_free_challenges, streak_history, and milestone_records tables',
    statements: [
      `CREATE TABLE IF NOT EXISTS smoke_free_challenges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 5),
        started_at TEXT NOT NULL,
        target_end_at TEXT NOT NULL,
        completed_at TEXT,
        status TEXT NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')),
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_challenges_status
        ON smoke_free_challenges (status, created_at DESC);`,
      `CREATE TABLE IF NOT EXISTS streak_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
        end_reason TEXT NOT NULL CHECK (end_reason IN ('lapse', 'plan_change')),
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS milestone_records (
        milestone_id TEXT PRIMARY KEY NOT NULL,
        reached_at TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 8,
    description: 'Create reduction_target_history table for accurate historical allowances',
    statements: [
      `CREATE TABLE IF NOT EXISTS reduction_target_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        effective_date_key TEXT NOT NULL,
        daily_target_cigs INTEGER NOT NULL CHECK (daily_target_cigs >= 0 AND daily_target_cigs <= 100),
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_reduction_target_date
        ON reduction_target_history (effective_date_key DESC, id DESC);`,
    ],
  },
  {
    version: 9,
    description: 'Extend craving_logs with coping_strategy/target_duration and add active_craving_session',
    statements: [
      `ALTER TABLE craving_logs ADD COLUMN coping_strategy TEXT;`,
      `ALTER TABLE craving_logs ADD COLUMN target_duration_seconds INTEGER NOT NULL DEFAULT 0;`,
      `CREATE TABLE IF NOT EXISTS active_craving_session (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        intensity INTEGER NOT NULL CHECK (intensity >= 1 AND intensity <= 5),
        trigger TEXT,
        coping_strategy TEXT NOT NULL,
        target_duration_seconds INTEGER NOT NULL CHECK (target_duration_seconds >= 60),
        started_at TEXT NOT NULL,
        paused_at TEXT,
        accumulated_paused_seconds INTEGER NOT NULL DEFAULT 0 CHECK (accumulated_paused_seconds >= 0)
      );`,
    ],
  },
  {
    version: 10,
    description: 'Create reward_ledger and challenge_completions tables for deduplicated gamification',
    statements: [
      `CREATE TABLE IF NOT EXISTS reward_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_key TEXT UNIQUE NOT NULL,
        event_type TEXT NOT NULL,
        title TEXT NOT NULL,
        points INTEGER NOT NULL CHECK (points > 0),
        awarded_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_reward_ledger_awarded_at
        ON reward_ledger (awarded_at DESC, id DESC);`,
      `CREATE TABLE IF NOT EXISTS challenge_completions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        period_key TEXT NOT NULL,
        challenge_id TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        UNIQUE(period_key, challenge_id)
      );`,
    ],
  },
  {
    version: 11,
    description: 'Create daily_checkins table for 3-question accountability journal',
    statements: [
      `CREATE TABLE IF NOT EXISTS daily_checkins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_key TEXT UNIQUE NOT NULL,
        feeling TEXT NOT NULL,
        craving_management TEXT NOT NULL,
        today_goal TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_daily_checkins_date_key
        ON daily_checkins (date_key DESC);`,
    ],
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

export class MigrationError extends Error {
  constructor(
    message: string,
    public readonly version: number,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'MigrationError';
  }
}

export async function getSchemaVersion(db: Database): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  return row?.user_version ?? 0;
}

/** Validates that migrations are consecutive starting from 1. Throws if not. */
export function assertMigrationsAreValid(migrations: readonly Migration[]): void {
  migrations.forEach((m, index) => {
    if (m.version !== index + 1) {
      throw new MigrationError(
        `Migration at position ${index} has version ${m.version}; expected ${index + 1}`,
        m.version
      );
    }
    if (m.statements.length === 0) {
      throw new MigrationError(`Migration ${m.version} has no statements`, m.version);
    }
  });
}

/**
 * Brings the database schema up to date. Safe to call on every app start.
 * Returns the resulting schema version.
 */
export async function runMigrations(
  db: Database,
  migrations: readonly Migration[] = MIGRATIONS
): Promise<number> {
  assertMigrationsAreValid(migrations);

  // Connection-level settings (must run outside a transaction).
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const current = await getSchemaVersion(db);
  const latest = migrations.length;

  if (current > latest) {
    throw new MigrationError(
      `Database schema version ${current} is newer than this app supports (${latest}). Please update the app.`,
      current
    );
  }

  for (const migration of migrations.slice(current)) {
    await db.execAsync('BEGIN IMMEDIATE;');
    try {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
      // Version is an integer we control, never user input.
      await db.execAsync(`PRAGMA user_version = ${migration.version};`);
      await db.execAsync('COMMIT;');
    } catch (error) {
      try {
        await db.execAsync('ROLLBACK;');
      } catch {
        // Ignore rollback errors. The original error matters more.
      }
      throw new MigrationError(
        `Migration ${migration.version} (${migration.description}) failed`,
        migration.version,
        error
      );
    }
  }

  return getSchemaVersion(db);
}
