import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { MIN_TOUCH_TARGET, fontFamily, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  helper?: string;
  error?: string;
  prefix?: string;
  suffix?: string;
}

export function TextField({
  label,
  helper,
  error,
  prefix,
  suffix,
  ...inputProps
}: TextFieldProps) {
  const { colors } = useTheme();
  const hasError = Boolean(error);

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>

      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: colors.surface,
            borderColor: hasError ? colors.coral : colors.border,
            borderWidth: hasError ? 1.5 : 1,
          },
        ]}
      >
        {prefix ? (
          <AppText variant="label" color="textMuted">
            {prefix}
          </AppText>
        ) : null}

        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSubtle}
          style={[styles.input, { color: colors.text }]}
          {...inputProps}
        />

        {suffix ? (
          <AppText variant="caption" color="textMuted">
            {suffix}
          </AppText>
        ) : null}
      </View>

      {hasError ? (
        <AppText variant="caption" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color="textMuted">
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  inputRow: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.control,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    paddingVertical: spacing.sm,
  },
});
