/**
 * Settings domain: allowed keys, defaults and validation.
 * Pure logic with no React or database imports, so it can be unit tested in isolation.
 */

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const SUPPORTED_CURRENCIES = ['NGN'] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const SUPPORTED_COUNTRIES = ['NG'] as const;
export type CountryCode = (typeof SUPPORTED_COUNTRIES)[number];

export const BOOLEAN_STRINGS = ['true', 'false'] as const;
export type BooleanString = (typeof BOOLEAN_STRINGS)[number];

export const REMINDER_TIME_PRESETS = ['08:00', '09:00', '13:00', '19:00', '21:00'] as const;

export interface AppSettings {
  themePreference: ThemePreference;
  currency: CurrencyCode;
  country: CountryCode;
  remindersEnabled: BooleanString;
  reminderTime: string;
  quietHoursStart: string;
  quietHoursEnd: string;
  milestoneAlertsEnabled: BooleanString;
}

export type SettingKey = keyof AppSettings;

export const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  currency: 'NGN',
  country: 'NG',
  remindersEnabled: 'false',
  reminderTime: '09:00',
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  milestoneAlertsEnabled: 'true',
};

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseReminderTime(value: string): { hour: number; minute: number } | null {
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

const validators: { [K in SettingKey]: (value: unknown) => value is AppSettings[K] } = {
  themePreference: (v): v is ThemePreference =>
    typeof v === 'string' && (THEME_PREFERENCES as readonly string[]).includes(v),
  currency: (v): v is CurrencyCode =>
    typeof v === 'string' && (SUPPORTED_CURRENCIES as readonly string[]).includes(v),
  country: (v): v is CountryCode =>
    typeof v === 'string' && (SUPPORTED_COUNTRIES as readonly string[]).includes(v),
  remindersEnabled: (v): v is BooleanString =>
    typeof v === 'string' && (BOOLEAN_STRINGS as readonly string[]).includes(v),
  reminderTime: (v): v is string => typeof v === 'string' && TIME_PATTERN.test(v),
  quietHoursStart: (v): v is string => typeof v === 'string' && TIME_PATTERN.test(v),
  quietHoursEnd: (v): v is string => typeof v === 'string' && TIME_PATTERN.test(v),
  milestoneAlertsEnabled: (v): v is BooleanString =>
    typeof v === 'string' && (BOOLEAN_STRINGS as readonly string[]).includes(v),
};

export function isSettingKey(key: string): key is SettingKey {
  return Object.prototype.hasOwnProperty.call(validators, key);
}

export function isValidSetting<K extends SettingKey>(
  key: K,
  value: unknown
): value is AppSettings[K] {
  return validators[key](value);
}

/**
 * Builds a complete settings object from raw stored rows.
 * Unknown keys and invalid values are ignored and fall back to defaults,
 * so corrupted data can never crash the app.
 */
export function resolveSettings(rows: readonly { key: string; value: string }[]): AppSettings {
  const result: AppSettings = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (!isSettingKey(row.key)) continue;
    if (isValidSetting(row.key, row.value)) {
      (result as unknown as Record<string, string>)[row.key] = row.value;
    }
  }
  return result;
}
