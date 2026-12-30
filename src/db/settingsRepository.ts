import {
  type AppSettings,
  type SettingKey,
  isValidSetting,
  resolveSettings,
} from '@/domain/settings';

import type { Database } from './types';

export class InvalidSettingError extends Error {
  constructor(key: string) {
    super(`Invalid value for setting "${key}"`);
    this.name = 'InvalidSettingError';
  }
}

export async function loadSettings(db: Database): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
    []
  );
  return resolveSettings(rows);
}

/** Validates and saves one setting. Throws InvalidSettingError if the value is invalid. */
export async function saveSetting<K extends SettingKey>(
  db: Database,
  key: K,
  value: AppSettings[K],
  now: Date = new Date()
): Promise<void> {
  if (!isValidSetting(key, value)) {
    throw new InvalidSettingError(key);
  }
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, String(value), now.toISOString()]
  );
}
