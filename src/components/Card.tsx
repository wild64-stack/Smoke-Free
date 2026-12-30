import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, shadows, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export type CardVariant = 'default' | 'tinted' | 'gold' | 'coral' | 'outlined';

interface CardProps extends ViewProps {
  children: ReactNode;
  variant?: CardVariant;
}

export function Card({ children, variant = 'default', style, ...rest }: CardProps) {
  const { colors, scheme } = useTheme();

  const surfaceByVariant: Record<
    CardVariant,
    { bg: string; border: string; elevated: boolean }
  > = {
    default: { bg: colors.surface, border: colors.border, elevated: scheme === 'light' },
    tinted: { bg: colors.surfaceMuted, border: colors.surfaceTint, elevated: false },
    gold: { bg: colors.goldSoft, border: colors.goldSoft, elevated: false },
    coral: { bg: colors.coralSoft, border: colors.coralSoft, elevated: false },
    outlined: { bg: 'transparent', border: colors.border, elevated: false },
  };

  const visual = surfaceByVariant[variant];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: visual.bg,
          borderColor: visual.border,
        },
        visual.elevated ? shadows.sm : shadows.none,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
