import { StyleSheet, Text, type TextProps } from 'react-native';

import type { ThemeColors } from '@/theme/colors';
import { typography } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Variant = keyof typeof typography;

interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: keyof ThemeColors;
  /** Enables tabular numerals for counters, timers and financial figures. */
  tabular?: boolean;
}

export function AppText({
  variant = 'body',
  color = 'text',
  tabular = false,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const isHeading = variant === 'title' || variant === 'heading' || variant === 'display';
  const useTabular = tabular || variant === 'display' || variant === 'metric';

  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      maxFontSizeMultiplier={1.6}
      style={[
        styles[variant],
        { color: colors[color] },
        useTabular && styles.tabular,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  ...typography,
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
