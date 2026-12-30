import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';
import { Card } from './Card';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  tone?: 'mint' | 'gold' | 'lavender';
}

export function EmptyState({ icon, title, message, tone = 'mint' }: EmptyStateProps) {
  const { colors } = useTheme();

  const badge = {
    mint: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
    gold: { bg: colors.goldSoft, fg: colors.onGoldSoft },
    lavender: { bg: colors.lavenderSoft, fg: colors.text },
  }[tone];

  return (
    <Card style={styles.card}>
      <View style={[styles.iconWrap, { backgroundColor: badge.bg }]}>
        <Ionicons name={icon} size={iconSize.lg} color={badge.fg} accessible={false} />
      </View>
      <AppText variant="heading" style={styles.center}>
        {title}
      </AppText>
      <AppText color="textMuted" style={styles.center}>
        {message}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  center: {
    textAlign: 'center',
  },
});
