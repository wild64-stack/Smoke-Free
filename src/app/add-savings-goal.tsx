import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { TextField } from '@/components/TextField';
import { useDatabase } from '@/db/DatabaseProvider';
import { useFeedback } from '@/providers/FeedbackProvider';
import { SavingsGoalValidationError, createSavingsGoal } from '@/db/savingsRepository';
import {
  type SavingsGoalValidationErrors,
  validateSavingsGoalInput,
} from '@/domain/savings';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function AddSavingsGoalScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { showFeedback } = useFeedback();

  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [errors, setErrors] = useState<SavingsGoalValidationErrors>({});
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const input = {
      title,
      targetNaira: Number.parseFloat(amountText.replace(/,/g, '').trim()),
    };

    const validation = validateSavingsGoalInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await createSavingsGoal(db, input);
      showFeedback({
        title: 'Savings goal created',
        message: `"${validation.data.title}" added to your goals.`,
        tone: 'success',
      });
      router.back();
    } catch (error) {
      if (error instanceof SavingsGoalValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Failed to create savings goal', error);
        Alert.alert('Could not save goal', 'Please try again.');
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
          Give your smoke-free savings a clear purpose — from a special treat to a long-term goal.
        </AppText>

        <Card>
          <TextField
            label="Goal name"
            placeholder="e.g. New headphones, Weekend getaway"
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (errors.title) setErrors((e) => ({ ...e, title: undefined }));
            }}
            maxLength={60}
            error={errors.title}
          />

          <TextField
            label="Target amount"
            prefix="₦"
            placeholder="e.g. 50000"
            value={amountText}
            onChangeText={(text) => {
              setAmountText(text.replace(/[^0-9.]/g, ''));
              if (errors.targetNaira) setErrors((e) => ({ ...e, targetNaira: undefined }));
            }}
            keyboardType="decimal-pad"
            helper="In Nigerian Naira (NGN)."
            error={errors.targetNaira}
          />
        </Card>

        <Button label="Create savings goal" onPress={handleSave} loading={saving} />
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
});
