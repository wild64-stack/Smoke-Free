import type { ThemePreference } from '@/domain/settings';

export type ColorScheme = 'light' | 'dark';

/** Pure helper: decides the active scheme from the user preference and system setting. */
export function resolveColorScheme(
  preference: ThemePreference,
  system: string | null | undefined
): ColorScheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'dark' ? 'dark' : 'light';
}
