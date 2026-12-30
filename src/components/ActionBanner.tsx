import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { iconSize, radius, shadows, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';

export type FeedbackTone = 'success' | 'info' | 'gentle';

export interface FeedbackMessage {
  title: string;
  message?: string;
  tone?: FeedbackTone;
}

interface ActionBannerProps {
  feedback: FeedbackMessage;
  onDismiss: () => void;
}

export function ActionBanner({ feedback, onDismiss }: ActionBannerProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tone = feedback.tone ?? 'success';

  const visual = {
    success: {
      bg: colors.heroSurface,
      fg: colors.heroText,
      sub: colors.heroTextMuted,
      icon: 'checkmark-circle' as const,
      iconColor: colors.heroAccent,
    },
    info: {
      bg: colors.surface,
      fg: colors.text,
      sub: colors.textMuted,
      icon: 'information-circle' as const,
      iconColor: colors.primary,
    },
    gentle: {
      bg: colors.coralSoft,
      fg: colors.onCoralSoft,
      sub: colors.onCoralSoft,
      icon: 'heart' as const,
      iconColor: colors.coral,
    },
  }[tone];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { top: insets.top + spacing.sm }]}
    >
      <Pressable
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${feedback.title}${feedback.message ? `. ${feedback.message}` : ''}. Tap to dismiss.`}
        onPress={onDismiss}
        style={[
          styles.banner,
          { backgroundColor: visual.bg, borderColor: colors.border },
          shadows.md,
        ]}
      >
        <Ionicons
          name={visual.icon}
          size={iconSize.md}
          color={visual.iconColor}
          accessible={false}
        />
        <View style={styles.textWrap}>
          <AppText variant="label" style={{ color: visual.fg }}>
            {feedback.title}
          </AppText>
          {feedback.message ? (
            <AppText variant="caption" style={{ color: visual.sub }}>
              {feedback.message}
            </AppText>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 100,
  },
  banner: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
});
