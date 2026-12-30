import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';

import type { BreathPhase } from '@/domain/cravingSos';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';

interface BreathingCircleProps {
  phase: BreathPhase;
  secondsRemainingInPhase: number;
  running: boolean;
}

const BASE_SIZE = 204;

export function BreathingCircle({
  phase,
  secondsRemainingInPhase,
  running,
}: BreathingCircleProps) {
  const { colors } = useTheme();
  const [scale] = useState(() => new Animated.Value(0.86));
  const [haloOpacity] = useState(() => new Animated.Value(0.18));

  useEffect(() => {
    let active = true;

    const targetScale = phase.key === 'inhale' ? 1.15 : phase.key === 'hold' ? 1.15 : 0.85;
    const targetOpacity = phase.key === 'exhale' ? 0.14 : 0.28;

    if (!running) {
      scale.stopAnimation();
      haloOpacity.stopAnimation();
      return;
    }

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (!active) return;
        if (reduceMotion) {
          scale.setValue(1);
          haloOpacity.setValue(0.2);
          return;
        }
        const durationMs = Math.max(400, phase.durationSec * 1000);
        Animated.parallel([
          Animated.timing(scale, {
            toValue: targetScale,
            duration: durationMs,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: targetOpacity,
            duration: durationMs,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]).start();
      })
      .catch(() => {
        if (active) scale.setValue(1);
      });

    return () => {
      active = false;
    };
  }, [phase.key, phase.durationSec, running, scale, haloOpacity]);

  return (
    <View
      style={styles.stage}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${phase.label}. ${phase.instruction}. ${secondsRemainingInPhase} seconds remaining.`}
    >
      <Animated.View
        style={[
          styles.outerHalo,
          {
            backgroundColor: colors.heroAccent,
            opacity: haloOpacity,
            transform: [{ scale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.innerCircle,
          {
            borderColor: colors.heroAccent,
            backgroundColor: 'rgba(221, 235, 225, 0.14)',
            transform: [{ scale }],
          },
        ]}
      >
        <AppText variant="heading" color="heroText">
          {phase.label}
        </AppText>
        <AppText variant="display" color="heroAccent" tabular>
          {secondsRemainingInPhase}
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: BASE_SIZE + 64,
    height: BASE_SIZE + 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    position: 'absolute',
    width: BASE_SIZE + 34,
    height: BASE_SIZE + 34,
    borderRadius: (BASE_SIZE + 34) / 2,
  },
  innerCircle: {
    width: BASE_SIZE,
    height: BASE_SIZE,
    borderRadius: BASE_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
