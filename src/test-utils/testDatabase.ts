/**
 * In-memory SQLite adapter for tests, built on Node's built-in `node:sqlite`.
 * It runs the real SQL from migrations and repositories against a real SQLite engine.
 */
import type { Database, SQLParam } from '@/db/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: SQLParam[]): { lastInsertRowid: number | bigint; changes: number | bigint };
      get(...params: SQLParam[]): unknown;
      all(...params: SQLParam[]): unknown[];
    };
    close(): void;
  };
};

export interface TestDatabase extends Database {
  close(): void;
  /** SQL statements passed to execAsync, in order (for assertions). */
  executed: string[];
}

export function createTestDatabase(): TestDatabase {
  const raw = new DatabaseSync(':memory:');
  const executed: string[] = [];
  return {
    executed,
    async execAsync(source) {
      executed.push(source);
      raw.exec(source);
    },
    async runAsync(source, params) {
      const r = raw.prepare(source).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async getFirstAsync<T>(source: string, params: SQLParam[]) {
      return (raw.prepare(source).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(source: string, params: SQLParam[]) {
      return raw.prepare(source).all(...params) as T[];
    },
    close: () => raw.close(),
  };
}
