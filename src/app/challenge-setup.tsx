import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { ChallengeValidationError } from '@/db/timersRepository';
import {
  CHALLENGE_PRESETS,
  formatChallengeDuration,
  validateChallengeDuration,
} from '@/domain/challenges';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useTimers } from '@/providers/TimersProvider';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function ChallengeSetupScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { startNewChallenge } = useTimers();
  const { showFeedback } = useFeedback();

  const [selectedMinutes, setSelectedMinutes] = useState<number>(60);
  const [customHoursText, setCustomHoursText] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const effectiveMinutes =
    customHoursText.trim().length > 0
      ? Math.round(Number.parseFloat(customHoursText.trim()) * 60)
      : selectedMinutes;

  async function handleStart() {
    const check = validateChallengeDuration(effectiveMinutes);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setSaving(true);
    setError(undefined);
    try {
      await startNewChallenge(check.minutes);
      showFeedback({
        title: `${formatChallengeDuration(check.minutes)} challenge started`,
        message: 'Your main smoke-free clock remains untouched.',
        tone: 'success',
      });
      router.back();
    } catch (err) {
      if (err instanceof ChallengeValidationError) {
        setError(err.message);
      } else {
        console.error('[SmokeFree] Failed to start challenge', err);
        Alert.alert('Could not start challenge', 'Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
      >
        <Card variant="tinted">
          <AppText variant="label" color="onPrimarySoft">
            Independent focus timer
          </AppText>
          <AppText variant="caption" color="onPrimarySoft">
            Smoke-free challenges run alongside your main smoke-free clock and streak. Starting or
            changing a challenge never resets your overall progress.
          </AppText>
        </Card>

        <Card>
          <AppText variant="heading">Choose a challenge duration</AppText>
          <View style={styles.chipRow}>
            {CHALLENGE_PRESETS.map((preset) => (
              <Chip
                key={preset.minutes}
                label={preset.label}
                selected={customHoursText.trim().length === 0 && selectedMinutes === preset.minutes}
                onPress={() => {
                  setSelectedMinutes(preset.minutes);
                  setCustomHoursText('');
                  setError(undefined);
                }}
              />
            ))}
          </View>
        </Card>

        <Card>
          <TextField
            label="Or enter custom hours (optional)"
            placeholder="e.g. 4 or 48"
            value={customHoursText}
            onChangeText={(text) => {
              setCustomHoursText(text.replace(/[^0-9.]/g, ''));
              setError(undefined);
            }}
            keyboardType="decimal-pad"
            suffix="hours"
            helper="Leave blank to use the selected preset above."
            error={error}
          />
        </Card>

        <Button
          label="Start my smoke-free challenge"
          icon="timer-outline"
          onPress={handleStart}
          loading={saving}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
