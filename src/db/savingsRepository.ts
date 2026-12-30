import {
  type SavingsGoal,
  type SavingsGoalInput,
  type SavingsGoalValidationErrors,
  validateSavingsGoalInput,
} from '@/domain/savings';

import type { Database } from './types';

interface SavingsGoalRow {
  id: number;
  title: string;
  target_kobo: number;
  created_at: string;
  updated_at: string;
}

export class SavingsGoalValidationError extends Error {
  constructor(public readonly errors: SavingsGoalValidationErrors) {
    super('Savings goal validation failed');
    this.name = 'SavingsGoalValidationError';
  }
}

function mapRow(row: SavingsGoalRow): SavingsGoal {
  return {
    id: row.id,
    title: row.title,
    targetKobo: row.target_kobo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listSavingsGoals(db: Database): Promise<SavingsGoal[]> {
  const rows = await db.getAllAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals ORDER BY created_at DESC, id DESC',
    []
  );
  return rows.map(mapRow);
}

export async function createSavingsGoal(
  db: Database,
  input: SavingsGoalInput,
  now: Date = new Date()
): Promise<SavingsGoal> {
  const validation = validateSavingsGoalInput(input);
  if (!validation.valid) throw new SavingsGoalValidationError(validation.errors);

  const ts = now.toISOString();
  const result = await db.runAsync(
    `INSERT INTO savings_goals (title, target_kobo, created_at, updated_at)
     VALUES (?, ?, ?, ?)`,
    [validation.data.title, validation.data.targetKobo, ts, ts]
  );

  const row = await db.getFirstAsync<SavingsGoalRow>(
    'SELECT * FROM savings_goals WHERE id = ?',
    [result.lastInsertRowId]
  );
  if (!row) throw new Error('Savings goal was saved but could not be reloaded');
  return mapRow(row);
}

export async function deleteSavingsGoal(db: Database, id: number): Promise<boolean> {
  const result = await db.runAsync('DELETE FROM savings_goals WHERE id = ?', [id]);
  return result.changes > 0;
}
