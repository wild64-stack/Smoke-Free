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
import { type SegmentOption, SegmentedControl } from '@/components/SegmentedControl';
import { TextField } from '@/components/TextField';
import { LogValidationError } from '@/db/logsRepository';
import { COPING_ACTIVITIES } from '@/domain/cravingSos';
import {
  COMMON_TRIGGERS,
  INTENSITY_LABELS,
  type LogValidationErrors,
  validateCravingLogInput,
} from '@/domain/logs';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type OutcomeValue = 'resisted' | 'smoked';

const OUTCOME_OPTIONS: readonly SegmentOption<OutcomeValue>[] = [
  { value: 'resisted', label: 'I rode it out' },
  { value: 'smoked', label: 'I smoked' },
];

export default function LogCravingScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useTheme();
  const { showFeedback } = useFeedback();
  const { cravingLogs, addCravingLog, editCravingLog, removeCravingLog } = useLogs();

  const editId = id ? Number.parseInt(id, 10) : null;
  const existing = useMemo(
    () => (editId ? cravingLogs.find((item) => item.id === editId) ?? null : null),
    [editId, cravingLogs]
  );

  const [intensity, setIntensity] = useState(existing?.intensity ?? 3);
  const [outcome, setOutcome] = useState<OutcomeValue>(
    existing ? (existing.resisted ? 'resisted' : 'smoked') : 'resisted'
  );
  const [trigger, setTrigger] = useState<string | null>(existing?.trigger ?? null);
  const [copingStrategy, setCopingStrategy] = useState<string | null>(
    existing?.copingStrategy ?? null
  );
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<LogValidationErrors>({});
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const input = {
      intensity,
      resisted: outcome === 'resisted',
      loggedAt: existing?.loggedAt,
      durationSeconds: existing?.durationSeconds ?? 0,
      targetDurationSeconds: existing?.targetDurationSeconds ?? 0,
      trigger,
      copingStrategy,
      note,
    };

    const validation = validateCravingLogInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      if (existing) {
        await editCravingLog(existing.id, input);
        showFeedback({ title: 'Craving record updated', tone: 'info' });
      } else {
        await addCravingLog(input);
        showFeedback(
          outcome === 'resisted'
            ? {
                title: 'Craving resisted!',
                message: 'Saved to your support history.',
                tone: 'success',
              }
            : {
                title: 'Craving logged',
                message: 'Tracking triggers helps you prepare next time.',
                tone: 'gentle',
              }
        );
      }
      router.back();
    } catch (error) {
      if (error instanceof LogValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Failed to save craving log', error);
        Alert.alert('Could not save', 'Your craving entry was not saved. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!existing) return;
    Alert.alert('Delete craving record?', 'This will remove it from your support history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setSaving(true);
          try {
            await removeCravingLog(existing.id);
            showFeedback({ title: 'Craving record removed', tone: 'info' });
            router.back();
          } catch (error) {
            console.error('[SmokeFree] Failed to delete craving log', error);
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
        <Card>
          <AppText variant="heading">How strong was the craving?</AppText>
          <AppText variant="caption" color="textMuted">
            {intensity} / 5 — {INTENSITY_LABELS[intensity]}
          </AppText>
          <View style={styles.intensityRow} accessibilityRole="radiogroup">
            {[1, 2, 3, 4, 5].map((level) => {
              const selected = level === intensity;
              return (
                <Pressable
                  key={level}
                  accessibilityRole="radio"
                  accessibilityLabel={`Intensity ${level}, ${INTENSITY_LABELS[level]}`}
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => setIntensity(level)}
                  style={[
                    styles.levelBtn,
                    {
                      backgroundColor: selected ? colors.primary : colors.surfaceMuted,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <AppText
                    variant="label"
                    tabular
                    style={{ color: selected ? colors.onPrimary : colors.text }}
                  >
                    {level}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <AppText variant="heading">How did it go?</AppText>
          <SegmentedControl
            accessibilityLabel="Craving outcome"
            options={OUTCOME_OPTIONS}
            value={outcome}
            onChange={setOutcome}
          />
        </Card>

        <Card>
          <AppText variant="heading">Trigger (optional)</AppText>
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

        <Card>
          <AppText variant="heading">Coping strategy used (optional)</AppText>
          <View style={styles.chipRow}>
            {COPING_ACTIVITIES.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                selected={copingStrategy === item.id}
                onPress={() => setCopingStrategy((prev) => (prev === item.id ? null : item.id))}
              />
            ))}
          </View>
        </Card>

        <TextField
          label="Note (optional)"
          placeholder="What helped, or what noticed?"
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={3}
          maxLength={240}
          error={errors.note}
        />

        <Button
          label={existing ? 'Save changes' : 'Save craving'}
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
  intensityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  levelBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
