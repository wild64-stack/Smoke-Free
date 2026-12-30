import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useDatabase } from '@/db/DatabaseProvider';
import { recordLapseTransaction } from '@/db/lapseRepository';
import { LogValidationError } from '@/db/logsRepository';
import { awardRewardIfNew } from '@/db/rewardsRepository';
import { COMMON_TRIGGERS, type LogValidationErrors, validateSmokeLogInput } from '@/domain/logs';
import { buildSmokeLogFeedback } from '@/domain/reductionPlan';
import { REWARD_POINTS } from '@/domain/rewards';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useTimers } from '@/providers/TimersProvider';
import { MIN_TOUCH_TARGET, iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function LogSmokeScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { profile } = useProfile();
  const { showFeedback } = useFeedback();
  const { smokeLogs, todayCigarettes, addSmokeLog, editSmokeLog, removeSmokeLog, refreshLogs } =
    useLogs();
  const { refreshTimers } = useTimers();

  const editId = id ? Number.parseInt(id, 10) : null;
  const existing = useMemo(
    () => (editId ? smokeLogs.find((item) => item.id === editId) ?? null : null),
    [editId, smokeLogs]
  );

  const isSmokeFreePlan = profile ? profile.quitMode !== 'reduce' : false;
  const [count, setCount] = useState(existing?.count ?? 1);
  const [trigger, setTrigger] = useState<string | null>(existing?.trigger ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<LogValidationErrors>({});
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const input = {
      count,
      isLapse: existing ? existing.isLapse : isSmokeFreePlan,
      loggedAt: existing?.loggedAt,
      trigger,
      note,
    };

    const validation = validateSmokeLogInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      if (existing) {
        await editSmokeLog(existing.id, input);
        showFeedback({ title: 'Entry updated', tone: 'info' });
        router.back();
      } else if (isSmokeFreePlan && profile) {
        // Determine start of current smoke-free streak before this lapse.
        let streakStartIso = profile.quitDate;
        const quitMs = Date.parse(profile.quitDate);
        let latestMs = Number.isNaN(quitMs) ? 0 : quitMs;
        for (const item of smokeLogs) {
          if (item.isLapse) {
            const ms = Date.parse(item.loggedAt);
            if (!Number.isNaN(ms) && ms > latestMs) {
              latestMs = ms;
              streakStartIso = item.loggedAt;
            }
          }
        }
        const lapseResult = await recordLapseTransaction(db, input, streakStartIso);
        await awardRewardIfNew(db, {
          eventKey: `honest_daily_log:${lapseResult.smokeLog.dateKey}`,
          eventType: 'honest_daily_log',
          title: 'Recorded progress honestly',
          points: REWARD_POINTS.honestDailyLog,
        }).catch(() => {});
        await Promise.all([refreshLogs(), refreshTimers()]);
        router.replace({
          pathname: '/lapse-recovery',
          params: { archivedMinutes: String(lapseResult.archivedStreakMinutes) },
        });
      } else {
        const saved = await addSmokeLog(input);
        await awardRewardIfNew(db, {
          eventKey: `honest_daily_log:${saved.dateKey}`,
          eventType: 'honest_daily_log',
          title: 'Recorded progress honestly',
          points: REWARD_POINTS.honestDailyLog,
        }).catch(() => {});
        showFeedback(
          buildSmokeLogFeedback(
            count,
            todayCigarettes + count,
            profile?.dailyTargetCigs ?? 0,
            !isSmokeFreePlan
          )
        );
        router.back();
      }
    } catch (error) {
      if (error instanceof LogValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Failed to save smoke log', error);
        Alert.alert('Could not save', 'Your entry was not saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!existing) return;
    Alert.alert('Delete entry?', 'This will remove the record from your history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await removeSmokeLog(existing.id);
            showFeedback({ title: 'Entry removed', tone: 'info' });
            router.back();
          } catch (error) {
            console.error('[SmokeFree] Failed to delete smoke log', error);
            Alert.alert('Could not delete', 'Please try again.');
          } finally {
            setSaving(false);
          }
        },
      },
    ]);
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
        {isSmokeFreePlan ? (
          <Card variant="coral">
            <AppText variant="label" color="onCoralSoft">
              Be kind to yourself
            </AppText>
            <AppText variant="caption" color="onCoralSoft">
              A slip does not erase your progress or lifetime achievements. Recording it honestly
              helps you recognise triggers and move forward.
            </AppText>
          </Card>
        ) : null}

        <Card>
          <AppText variant="heading">How many cigarettes?</AppText>
          <View style={styles.stepperRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrease count"
              onPress={() => setCount((c) => Math.max(1, c - 1))}
              style={[
                styles.stepperBtn,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
              ]}
            >
              <Ionicons name="remove" size={iconSize.md} color={colors.text} accessible={false} />
            </Pressable>

            <View style={styles.countCenter}>
              <AppText variant="display" tabular>
                {count}
              </AppText>
              <AppText variant="caption" color="textMuted">
                cigarette{count === 1 ? '' : 's'}
              </AppText>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Increase count"
              onPress={() => setCount((c) => Math.min(50, c + 1))}
              style={[
                styles.stepperBtn,
                { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
              ]}
            >
              <Ionicons name="add" size={iconSize.md} color={colors.onPrimarySoft} accessible={false} />
            </Pressable>
          </View>
          {errors.count ? (
            <AppText variant="caption" style={{ color: colors.danger }}>
              {errors.count}
            </AppText>
          ) : null}
        </Card>

        <Card>
          <AppText variant="heading">What triggered it? (optional)</AppText>
          <View style={styles.chipRow}>
            {COMMON_TRIGGERS.map((item) => (
              <Chip
                key={item}
                label={item}
                selected={trigger === item}
                onPress={() => setTrigger((prev) => (prev === item ? null : item))}
              />
            ))}
          </View>
        </Card>

        <TextField
          label="Reflection note (optional)"
          placeholder="What was happening or how did you feel?"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          maxLength={240}
          error={errors.note}
        />

        <Button
          label={existing ? 'Save changes' : isSmokeFreePlan ? 'Record slip' : 'Save entry'}
          onPress={handleSave}
          loading={saving}
        />

        {existing ? (
          <Button label="Delete entry" variant="ghost" onPress={handleDelete} disabled={saving} />
        ) : null}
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
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  stepperBtn: {
    width: MIN_TOUCH_TARGET + 8,
    height: MIN_TOUCH_TARGET + 8,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countCenter: {
    alignItems: 'center',
    gap: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
