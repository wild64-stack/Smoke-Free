import {
  type CheckinValidationErrors,
  type DailyCheckin,
  type DailyCheckinInput,
  validateDailyCheckinInput,
} from '@/domain/checkins';
import { formatDateYMD, parseYMD } from '@/domain/profile';

import type { Database } from './types';

interface CheckinRow {
  id: number;
  date_key: string;
  feeling: string;
  craving_management: string;
  today_goal: string;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export class CheckinValidationError extends Error {
  constructor(public readonly errors: CheckinValidationErrors) {
    super('Daily check-in validation failed');
    this.name = 'CheckinValidationError';
  }
}

function mapRow(row: CheckinRow): DailyCheckin {
  return {
    id: row.id,
    dateKey: row.date_key,
    feeling: row.feeling,
    cravingManagement: row.craving_management,
    todayGoal: row.today_goal,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getCheckinForDate(
  db: Database,
  dateKey: string
): Promise<DailyCheckin | null> {
  const row = await db.getFirstAsync<CheckinRow>(
    'SELECT * FROM daily_checkins WHERE date_key = ?',
    [dateKey]
  );
  return row ? mapRow(row) : null;
}

export async function listDailyCheckins(db: Database, limit = 60): Promise<DailyCheckin[]> {
  const rows = await db.getAllAsync<CheckinRow>(
    'SELECT * FROM daily_checkins ORDER BY date_key DESC, id DESC LIMIT ?',
    [limit]
  );
  return rows.map(mapRow);
}

/**
 * Inserts or updates the daily check-in for `dateKey` (defaults to today).
 * Preserves created_at on same-day edits.
 */
export async function upsertDailyCheckin(
  db: Database,
  input: DailyCheckinInput,
  dateKey?: string,
  now: Date = new Date()
): Promise<DailyCheckin> {
  const validation = validateDailyCheckinInput(input);
  if (!validation.valid) throw new CheckinValidationError(validation.errors);

  const key = dateKey ?? formatDateYMD(now);
  if (!parseYMD(key)) {
    throw new Error('Invalid dateKey for daily check-in');
  }

  const ts = now.toISOString();
  await db.runAsync(
    `INSERT INTO daily_checkins (
       date_key, feeling, craving_management, today_goal, note, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date_key) DO UPDATE SET
       feeling = excluded.feeling,
       craving_management = excluded.craving_management,
       today_goal = excluded.today_goal,
       note = excluded.note,
       updated_at = excluded.updated_at`,
    [
      key,
      validation.data.feeling,
      validation.data.cravingManagement,
      validation.data.todayGoal,
      validation.data.note,
      ts,
      ts,
    ]
  );

  const saved = await getCheckinForDate(db, key);
  if (!saved) throw new Error('Daily check-in was saved but could not be reloaded');
  return saved;
}
