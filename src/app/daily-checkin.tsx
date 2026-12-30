import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useDatabase } from '@/db/DatabaseProvider';
import {
  CheckinValidationError,
  getCheckinForDate,
  upsertDailyCheckin,
} from '@/db/checkinsRepository';
import { awardRewardIfNew } from '@/db/rewardsRepository';
import {
  CRAVING_MANAGEMENT_OPTIONS,
  type CheckinValidationErrors,
  DAILY_GOAL_PRESETS,
  FEELING_OPTIONS,
  validateDailyCheckinInput,
} from '@/domain/checkins';
import { formatDateYMD } from '@/domain/profile';
import { REWARD_POINTS } from '@/domain/rewards';
import { useFeedback } from '@/providers/FeedbackProvider';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function DailyCheckinScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { showFeedback } = useFeedback();

  const todayKey = formatDateYMD(new Date());
  const [feeling, setFeeling] = useState<string>(FEELING_OPTIONS[1]);
  const [cravingManagement, setCravingManagement] = useState<string>(CRAVING_MANAGEMENT_OPTIONS[0]);
  const [todayGoal, setTodayGoal] = useState<string>(DAILY_GOAL_PRESETS[0]);
  const [note, setNote] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<CheckinValidationErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getCheckinForDate(db, todayKey)
      .then((existing) => {
        if (active && existing) {
          setFeeling(existing.feeling);
          setCravingManagement(existing.cravingManagement);
          setTodayGoal(existing.todayGoal);
          setNote(existing.note ?? '');
          setIsEditing(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [db, todayKey]);

  async function handleSave() {
    const input = { feeling, cravingManagement, todayGoal, note };
    const validation = validateDailyCheckinInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await upsertDailyCheckin(db, input, todayKey);
      const reward = await awardRewardIfNew(db, {
        eventKey: `daily_checkin:${todayKey}`,
        eventType: 'daily_checkin',
        title: 'Completed daily check-in',
        points: REWARD_POINTS.dailyCheckin,
      });

      showFeedback({
        title: reward.awarded
          ? `Check-in saved · +${REWARD_POINTS.dailyCheckin} pts`
          : 'Today’s check-in updated',
        message: `Today's goal: ${validation.data.todayGoal}`,
        tone: 'success',
      });
      router.back();
    } catch (error) {
      if (error instanceof CheckinValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Failed to save daily check-in', error);
        Alert.alert('Could not save check-in', 'Please try again.');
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
        <AppText color="textMuted">
          A 60-second reflection saved to your personal progress journal.
        </AppText>

        <Card>
          <AppText variant="heading">1. How are you feeling about your journey?</AppText>
          <View style={styles.chipRow}>
            {FEELING_OPTIONS.map((opt) => (
              <Chip
                key={opt}
                label={opt}
                selected={feeling === opt}
                onPress={() => {
                  setFeeling(opt);
                  if (errors.feeling) setErrors((e) => ({ ...e, feeling: undefined }));
                }}
              />
            ))}
          </View>
          {errors.feeling ? (
            <AppText variant="caption" style={{ color: colors.danger }}>
              {errors.feeling}
            </AppText>
          ) : null}
        </Card>

        <Card>
          <AppText variant="heading">2. How did you manage your cravings?</AppText>
          <View style={styles.chipRow}>
            {CRAVING_MANAGEMENT_OPTIONS.map((opt) => (
              <Chip
                key={opt}
                label={opt}
                selected={cravingManagement === opt}
                onPress={() => {
                  setCravingManagement(opt);
                  if (errors.cravingManagement) {
                    setErrors((e) => ({ ...e, cravingManagement: undefined }));
                  }
                }}
              />
            ))}
          </View>
        </Card>

        <Card>
          <AppText variant="heading">3. What is your goal for today?</AppText>
          <View style={styles.chipRow}>
            {DAILY_GOAL_PRESETS.map((opt) => (
              <Chip
                key={opt}
                label={opt}
                selected={todayGoal === opt}
                onPress={() => {
                  setTodayGoal(opt);
                  if (errors.todayGoal) setErrors((e) => ({ ...e, todayGoal: undefined }));
                }}
              />
            ))}
          </View>
          <TextField
            label="Or write your own goal"
            value={todayGoal}
            onChangeText={(text) => {
              setTodayGoal(text);
              if (errors.todayGoal) setErrors((e) => ({ ...e, todayGoal: undefined }));
            }}
            maxLength={120}
            error={errors.todayGoal}
          />
        </Card>

        <TextField
          label="Journal note (optional)"
          placeholder="Any thoughts, wins, or triggers to remember?"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          maxLength={240}
          error={errors.note}
        />

        <Button
          label={isEditing ? "Update today's check-in" : 'Save check-in'}
          icon="checkmark-circle-outline"
          onPress={handleSave}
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
