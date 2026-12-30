import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  accent?: 'primary' | 'gold' | 'lavender';
}

export function StatCard({ label, value, icon, accent = 'primary' }: StatCardProps) {
  const { colors } = useTheme();
  const badge = {
    primary: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
    gold: { bg: colors.goldSoft, fg: colors.onGoldSoft },
    lavender: { bg: colors.lavenderSoft, fg: colors.text },
  }[accent];

  return (
    <Card style={styles.card}>
      <View style={[styles.iconBadge, { backgroundColor: badge.bg }]}>
        <Ionicons name={icon} size={iconSize.sm} color={badge.fg} accessible={false} />
      </View>
      <AppText
        variant="metric"
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
      >
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted" numberOfLines={1}>
        {label}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    gap: spacing.xs,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
});
