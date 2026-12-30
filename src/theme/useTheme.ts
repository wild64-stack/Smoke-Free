import { useContext } from 'react';
import { useColorScheme } from 'react-native';

import { SettingsContext } from '@/providers/SettingsProvider';

import { type ColorScheme, resolveColorScheme } from './colorScheme';
import { type ThemeColors, darkColors, lightColors } from './colors';

export interface Theme {
  scheme: ColorScheme;
  colors: ThemeColors;
}

/**
 * Returns the active theme. Works outside SettingsProvider too (for example,
 * on the database loading screen) by following the system setting.
 */
export function useTheme(): Theme {
  const system = useColorScheme();
  const settings = useContext(SettingsContext);
  const scheme = resolveColorScheme(settings?.settings.themePreference ?? 'system', system);
  return { scheme, colors: scheme === 'dark' ? darkColors : lightColors };
}
