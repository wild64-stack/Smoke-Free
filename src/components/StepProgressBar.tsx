import { StyleSheet, View } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

interface StepProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export function StepProgressBar({ currentStep, totalSteps }: StepProgressBarProps) {
  const { colors } = useTheme();
  const safeTotal = Math.max(1, totalSteps);
  const ratio = Math.min(1, Math.max(0, currentStep / safeTotal));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: safeTotal, now: currentStep }}
      style={[styles.track, { backgroundColor: colors.surfaceTint }]}
    >
      <View
        style={[
          styles.fill,
          { backgroundColor: colors.primary, width: `${Math.round(ratio * 100)}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
