import { type QuitReason, validateQuitReason } from '@/domain/cravingSos';

import type { Database } from './types';

interface QuitReasonRow {
  id: number;
  reason: string;
  created_at: string;
}

export class QuitReasonValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuitReasonValidationError';
  }
}

export async function listQuitReasons(db: Database): Promise<QuitReason[]> {
  const rows = await db.getAllAsync<QuitReasonRow>(
    'SELECT id, reason, created_at FROM quit_reasons ORDER BY created_at DESC, id DESC',
    []
  );
  return rows.map((r) => ({ id: r.id, reason: r.reason, createdAt: r.created_at }));
}

export async function createQuitReason(
  db: Database,
  rawReason: string,
  now: Date = new Date()
): Promise<QuitReason> {
  const check = validateQuitReason(rawReason);
  if (!check.valid) throw new QuitReasonValidationError(check.error);

  const ts = now.toISOString();
  const result = await db.runAsync(
    'INSERT INTO quit_reasons (reason, created_at) VALUES (?, ?)',
    [check.reason, ts]
  );

  const row = await db.getFirstAsync<QuitReasonRow>(
    'SELECT id, reason, created_at FROM quit_reasons WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Reason was saved but could not be reloaded');
  return { id: row.id, reason: row.reason, createdAt: row.created_at };
}

export async function deleteQuitReason(db: Database, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM quit_reasons WHERE id = ?', [id]);
  return result.changes > 0;
}
