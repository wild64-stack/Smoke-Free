import {
  type CravingLog,
  type CravingLogInput,
  type LogValidationErrors,
  type SmokeLog,
  type SmokeLogInput,
  validateCravingLogInput,
  validateSmokeLogInput,
} from '@/domain/logs';

import type { Database } from './types';

interface SmokeLogRow {
  id: number;
  logged_at: string;
  date_key: string;
  count: number;
  is_lapse: number;
  trigger: string | null;
  note: string | null;
  created_at: string;
  updated_at: string;
}

interface CravingLogRow {
  id: number;
  logged_at: string;
  date_key: string;
  intensity: number;
  trigger: string | null;
  coping_strategy: string | null;
  resisted: number;
  duration_seconds: number;
  target_duration_seconds: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export class LogValidationError extends Error {
  constructor(public readonly errors: LogValidationErrors) {
    super('Log validation failed');
    this.name = 'LogValidationError';
  }
}

function mapSmokeRow(row: SmokeLogRow): SmokeLog {
  return {
    id: row.id,
    loggedAt: row.logged_at,
    dateKey: row.date_key,
    count: row.count,
    isLapse: row.is_lapse === 1,
    trigger: row.trigger,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCravingRow(row: CravingLogRow): CravingLog {
  return {
    id: row.id,
    loggedAt: row.logged_at,
    dateKey: row.date_key,
    intensity: row.intensity,
    trigger: row.trigger,
    copingStrategy: row.coping_strategy ?? null,
    resisted: row.resisted === 1,
    durationSeconds: row.duration_seconds,
    targetDurationSeconds: row.target_duration_seconds ?? 0,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createSmokeLog(
  db: Database,
  input: SmokeLogInput,
  now: Date = new Date()
): Promise<SmokeLog> {
  const validation = validateSmokeLogInput(input, now);
  if (!validation.valid) throw new LogValidationError(validation.errors);

  const { data } = validation;
  const ts = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO smoke_logs (
       logged_at, date_key, count, is_lapse, trigger, note, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.loggedAt,
      data.dateKey,
      data.count,
      data.isLapse ? 1 : 0,
      data.trigger,
      data.note,
      ts,
      ts,
    ]
  );

  const row = await db.getFirstAsync<SmokeLogRow>(
    'SELECT * FROM smoke_logs WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Smoke log was saved but could not be reloaded');
  return mapSmokeRow(row);
}

export async function updateSmokeLog(
  db: Database,
  id: number,
  input: SmokeLogInput,
  now: Date = new Date()
): Promise<SmokeLog | null> {
  const validation = validateSmokeLogInput(input, now);
  if (!validation.valid) throw new LogValidationError(validation.errors);

  const { data } = validation;
  const result = await db.runAsync(
    `UPDATE smoke_logs
     SET logged_at = ?, date_key = ?, count = ?, is_lapse = ?, trigger = ?, note = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.loggedAt,
      data.dateKey,
      data.count,
      data.isLapse ? 1 : 0,
      data.trigger,
      data.note,
      now.toISOString(),
      id,
    ]
  );

  if (result.changes === 0) return null;
  const row = await db.getFirstAsync<SmokeLogRow>('SELECT * FROM smoke_logs WHERE id = ?', [id]);
  return row ? mapSmokeRow(row) : null;
}

export async function deleteSmokeLog(db: Database, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM smoke_logs WHERE id = ?', [id]);
  return result.changes > 0;
}

export async function listSmokeLogs(db: Database, limit = 200): Promise<SmokeLog[]> {
  const rows = await db.getAllAsync<SmokeLogRow>(
    'SELECT * FROM smoke_logs ORDER BY logged_at DESC, id DESC LIMIT ?',
    [limit]
  );
  return rows.map(mapSmokeRow);
}

export async function listSmokeLogsByDateRange(
  db: Database,
  startDateKey: string,
  endDateKey: string
): Promise<SmokeLog[]> {
  const rows = await db.getAllAsync<SmokeLogRow>(
    `SELECT * FROM smoke_logs
     WHERE date_key >= ? AND date_key <= ?
     ORDER BY logged_at DESC, id DESC`,
    [startDateKey, endDateKey]
  );
  return rows.map(mapSmokeRow);
}

export async function createCravingLog(
  db: Database,
  input: CravingLogInput,
  now: Date = new Date()
): Promise<CravingLog> {
  const validation = validateCravingLogInput(input, now);
  if (!validation.valid) throw new LogValidationError(validation.errors);

  const { data } = validation;
  const ts = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO craving_logs (
       logged_at, date_key, intensity, trigger, coping_strategy, resisted,
       duration_seconds, target_duration_seconds, note, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.loggedAt,
      data.dateKey,
      data.intensity,
      data.trigger,
      data.copingStrategy,
      data.resisted ? 1 : 0,
      data.durationSeconds,
      data.targetDurationSeconds,
      data.note,
      ts,
      ts,
    ]
  );

  const row = await db.getFirstAsync<CravingLogRow>(
    'SELECT * FROM craving_logs WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Craving log was saved but could not be reloaded');
  return mapCravingRow(row);
}

export async function updateCravingLog(
  db: Database,
  id: number,
  input: CravingLogInput,
  now: Date = new Date()
): Promise<CravingLog | null> {
  const validation = validateCravingLogInput(input, now);
  if (!validation.valid) throw new LogValidationError(validation.errors);

  const { data } = validation;
  const result = await db.runAsync(
    `UPDATE craving_logs
     SET logged_at = ?, date_key = ?, intensity = ?, trigger = ?, coping_strategy = ?, resisted = ?,
         duration_seconds = ?, target_duration_seconds = ?, note = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.loggedAt,
      data.dateKey,
      data.intensity,
      data.trigger,
      data.copingStrategy,
      data.resisted ? 1 : 0,
      data.durationSeconds,
      data.targetDurationSeconds,
      data.note,
      now.toISOString(),
      id,
    ]
  );

  if (result.changes === 0) return null;
  const row = await db.getFirstAsync<CravingLogRow>('SELECT * FROM craving_logs WHERE id = ?', [id]);
  return row ? mapCravingRow(row) : null;
}

export async function deleteCravingLog(db: Database, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM craving_logs WHERE id = ?', [id]);
  return result.changes > 0;
}

export async function listCravingLogs(db: Database, limit = 200): Promise<CravingLog[]> {
  const rows = await db.getAllAsync<CravingLogRow>(
    'SELECT * FROM craving_logs ORDER BY logged_at DESC, id DESC LIMIT ?',
    [limit]
  );
  return rows.map(mapCravingRow);
}

export async function listCravingLogsByDateRange(
  db: Database,
  startDateKey: string,
  endDateKey: string
): Promise<CravingLog[]> {
  const rows = await db.getAllAsync<CravingLogRow>(
    `SELECT * FROM craving_logs
     WHERE date_key >= ? AND date_key <= ?
     ORDER BY logged_at DESC, id DESC`,
    [startDateKey, endDateKey]
  );
  return rows.map(mapCravingRow);
}
