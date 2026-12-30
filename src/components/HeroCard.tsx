import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, shadows, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface HeroCardProps extends ViewProps {
  children: ReactNode;
}

/**
 * Deep Forest hero container (`24px` radius) used for primary wellness highlights.
 * Always pairs with `heroText`, `heroTextMuted`, and `heroAccent` colour tokens.
 */
export function HeroCard({ children, style, ...rest }: HeroCardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.hero,
        { backgroundColor: colors.heroSurface },
        shadows.md,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.hero,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
