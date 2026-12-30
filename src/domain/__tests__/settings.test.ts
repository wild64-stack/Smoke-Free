import { formatMoney, getCountryName, getCurrencyLabel } from '@/domain/locale';
import {
  isSettingKey,
  isValidSetting,
  parseReminderTime,
  resolveSettings,
} from '@/domain/settings';
import { resolveColorScheme } from '@/theme/colorScheme';

describe('settings validation', () => {
  it('validates theme preferences', () => {
    expect(isValidSetting('themePreference', 'dark')).toBe(true);
    expect(isValidSetting('themePreference', 'DARK')).toBe(false);
    expect(isValidSetting('themePreference', 1)).toBe(false);
    expect(isValidSetting('themePreference', null)).toBe(false);
  });

  it('only accepts supported currency and country', () => {
    expect(isValidSetting('currency', 'NGN')).toBe(true);
    expect(isValidSetting('currency', 'USD')).toBe(false);
    expect(isValidSetting('country', 'NG')).toBe(true);
    expect(isValidSetting('country', '')).toBe(false);
  });

  it('recognises known keys only', () => {
    expect(isSettingKey('currency')).toBe(true);
    expect(isSettingKey('toString')).toBe(false);
    expect(isSettingKey('__proto__')).toBe(false);
  });

  it('resolves stored rows over defaults', () => {
    expect(resolveSettings([{ key: 'themePreference', value: 'light' }]).themePreference).toBe(
      'light'
    );
  });

  it('validates reminder toggles and HH:MM reminder times', () => {
    expect(isValidSetting('remindersEnabled', 'true')).toBe(true);
    expect(isValidSetting('remindersEnabled', 'yes')).toBe(false);
    expect(isValidSetting('reminderTime', '09:00')).toBe(true);
    expect(isValidSetting('reminderTime', '23:59')).toBe(true);
    expect(isValidSetting('reminderTime', '24:00')).toBe(false);
    expect(isValidSetting('reminderTime', '9:00')).toBe(false);
    expect(parseReminderTime('19:30')).toEqual({ hour: 19, minute: 30 });
    expect(parseReminderTime('bad')).toBeNull();
  });
});

describe('resolveColorScheme', () => {
  it('uses explicit preference', () => {
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
    expect(resolveColorScheme('light', 'dark')).toBe('light');
  });
  it('follows the system when set to system, defaulting to light', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
    expect(resolveColorScheme('system', null)).toBe('light');
  });
});

describe('locale', () => {
  it('labels Nigeria and Naira', () => {
    expect(getCountryName('NG')).toBe('Nigeria');
    expect(getCurrencyLabel('NGN')).toBe('Nigerian Naira (₦)');
  });
  it('formats kobo amounts as Naira', () => {
    expect(formatMoney(150000, 'NGN')).toBe('₦1,500');
    expect(formatMoney(12345, 'NGN')).toBe('₦123.45');
    expect(formatMoney(0, 'NGN')).toBe('₦0');
    expect(formatMoney(Number.NaN, 'NGN')).toBe('₦0');
  });
});
