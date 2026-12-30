import {
  type ProfileInput,
  type ProfileValidationErrors,
  type UserProfile,
  isQuitMode,
  validateProfileInput,
} from '@/domain/profile';

import type { Database } from './types';

interface ProfileRow {
  id: number;
  display_name: string;
  quit_mode: string;
  baseline_cigs_per_day: number;
  cigs_per_pack: number;
  pack_price_kobo: number;
  quit_date: string;
  daily_target_cigs: number;
  created_at: string;
  updated_at: string;
}

export class ProfileValidationError extends Error {
  constructor(public readonly errors: ProfileValidationErrors) {
    super('Profile validation failed');
    this.name = 'ProfileValidationError';
  }
}

export async function loadProfile(db: Database): Promise<UserProfile | null> {
  const row = await db.getFirstAsync<ProfileRow>(
    `SELECT id, display_name, quit_mode, baseline_cigs_per_day, cigs_per_pack,
            pack_price_kobo, quit_date, daily_target_cigs, created_at, updated_at
     FROM user_profile
     WHERE id = 1`,
    []
  );

  if (!row || !isQuitMode(row.quit_mode)) {
    return null;
  }

  return {
    displayName: row.display_name,
    quitMode: row.quit_mode,
    baselineCigsPerDay: row.baseline_cigs_per_day,
    cigsPerPack: row.cigs_per_pack,
    packPriceKobo: row.pack_price_kobo,
    quitDate: row.quit_date,
    dailyTargetCigs: row.daily_target_cigs,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Validates and persists the single user profile row.
 * Preserves `created_at` on updates. Throws `ProfileValidationError` if invalid.
 */
export async function saveProfile(
  db: Database,
  input: ProfileInput,
  now: Date = new Date()
): Promise<UserProfile> {
  const validation = validateProfileInput(input, now);
  if (!validation.valid) {
    throw new ProfileValidationError(validation.errors);
  }

  const { data } = validation;
  const timestamp = now.toISOString();

  await db.runAsync(
    `INSERT INTO user_profile (
       id, display_name, quit_mode, baseline_cigs_per_day, cigs_per_pack,
       pack_price_kobo, quit_date, daily_target_cigs, created_at, updated_at
     ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       display_name = excluded.display_name,
       quit_mode = excluded.quit_mode,
       baseline_cigs_per_day = excluded.baseline_cigs_per_day,
       cigs_per_pack = excluded.cigs_per_pack,
       pack_price_kobo = excluded.pack_price_kobo,
       quit_date = excluded.quit_date,
       daily_target_cigs = excluded.daily_target_cigs,
       updated_at = excluded.updated_at`,
    [
      data.displayName,
      data.quitMode,
      data.baselineCigsPerDay,
      data.cigsPerPack,
      data.packPriceKobo,
      data.quitDate,
      data.dailyTargetCigs,
      timestamp,
      timestamp,
    ]
  );

  const saved = await loadProfile(db);
  if (!saved) {
    throw new Error('Profile was saved but could not be reloaded');
  }
  return saved;
}
