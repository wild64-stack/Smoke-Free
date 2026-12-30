import { parseYMD } from '@/domain/profile';
import type { ReductionTargetRecord } from '@/domain/reductionPlan';

import type { Database } from './types';

interface TargetHistoryRow {
  id: number;
  effective_date_key: string;
  daily_target_cigs: number;
  created_at: string;
}

export class ReductionTargetValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReductionTargetValidationError';
  }
}

export async function listReductionTargetHistory(db: Database): Promise<ReductionTargetRecord[]> {
  const rows = await db.getAllAsync<TargetHistoryRow>(
    'SELECT id, effective_date_key, daily_target_cigs, created_at FROM reduction_target_history ORDER BY effective_date_key DESC, id DESC',
    []
  );
  return rows.map((r) => ({
    id: r.id,
    effectiveDateKey: r.effective_date_key,
    dailyTargetCigs: r.daily_target_cigs,
    createdAt: r.created_at,
  }));
}

export async function recordReductionTarget(
  db: Database,
  effectiveDateKey: string,
  dailyTargetCigs: number,
  now: Date = new Date()
): Promise<ReductionTargetRecord> {
  if (!parseYMD(effectiveDateKey)) {
    throw new ReductionTargetValidationError('Effective date must be a valid YYYY-MM-DD date.');
  }
  if (!Number.isInteger(dailyTargetCigs) || dailyTargetCigs < 0 || dailyTargetCigs > 100) {
    throw new ReductionTargetValidationError('Daily target must be a whole number between 0 and 100.');
  }

  const ts = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO reduction_target_history (effective_date_key, daily_target_cigs, created_at)
     VALUES (?, ?, ?)`,
    [effectiveDateKey, dailyTargetCigs, ts]
  );

  const row = await db.getFirstAsync<TargetHistoryRow>(
    'SELECT id, effective_date_key, daily_target_cigs, created_at FROM reduction_target_history WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Reduction target was saved but could not be reloaded');
  return {
    id: row.id,
    effectiveDateKey: row.effective_date_key,
    dailyTargetCigs: row.daily_target_cigs,
    createdAt: row.created_at,
  };
}
