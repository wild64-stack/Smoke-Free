import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MIN_TOUCH_TARGET, iconSize, radius, shadows, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';

interface SelectableCardProps {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress: () => void;
}

export function SelectableCard({
  title,
  subtitle,
  icon,
  selected,
  onPress,
}: SelectableCardProps) {
  const { colors, scheme } = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${title}. ${subtitle}`}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: selected ? colors.surfaceMuted : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 2 : 1,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
        scheme === 'light' && !selected ? shadows.sm : shadows.none,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: selected ? colors.primary : colors.primarySoft },
        ]}
      >
        <Ionicons
          name={icon}
          size={iconSize.md}
          color={selected ? colors.onPrimary : colors.onPrimarySoft}
          accessible={false}
        />
      </View>

      <View style={styles.textWrap}>
        <AppText variant="heading">{title}</AppText>
        <AppText variant="body" color="textMuted">
          {subtitle}
        </AppText>
      </View>

      <Ionicons
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={iconSize.md}
        color={selected ? colors.primary : colors.textSubtle}
        accessible={false}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.card,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: spacing.xs,
  },
});
