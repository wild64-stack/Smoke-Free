/**
 * Minimal database interface used by migrations and repositories.
 * expo-sqlite's SQLiteDatabase satisfies it in the app; tests use an
 * in-memory adapter, which keeps data logic testable without a device.
 */
export type SQLParam = string | number | null;

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface Database {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SQLParam[]): Promise<RunResult>;
  getFirstAsync<T>(source: string, params: SQLParam[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: SQLParam[]): Promise<T[]>;
}
