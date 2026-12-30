import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SelectableCard } from '@/components/SelectableCard';
import { TextField } from '@/components/TextField';
import { ProfileValidationError } from '@/db/profileRepository';
import {
  type ProfileValidationErrors,
  type QuitMode,
  addDaysYMD,
  defaultDailyTarget,
  formatDateYMD,
  validateProfileInput,
} from '@/domain/profile';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function EditProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { showFeedback } = useFeedback();
  const { profile, saveUserProfile } = useProfile();

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [quitMode, setQuitMode] = useState<QuitMode>(profile?.quitMode ?? 'quit_now');
  const [baselineText, setBaselineText] = useState(String(profile?.baselineCigsPerDay ?? 10));
  const [cigsPerPackText, setCigsPerPackText] = useState(String(profile?.cigsPerPack ?? 20));
  const [packPriceText, setPackPriceText] = useState(
    profile ? String(profile.packPriceKobo / 100) : '1500'
  );
  const [dailyTargetText, setDailyTargetText] = useState(
    String(profile?.dailyTargetCigs || defaultDailyTarget(profile?.baselineCigsPerDay ?? 10))
  );
  const [dateText, setDateText] = useState(() =>
    profile ? formatDateYMD(new Date(profile.quitDate)) : formatDateYMD(new Date())
  );
  const [errors, setErrors] = useState<ProfileValidationErrors>({});
  const [saving, setSaving] = useState(false);

  function handleModeChange(mode: QuitMode) {
    setQuitMode(mode);
    setErrors({});
    if (mode === 'reduce') {
      const baseline = Number.parseInt(baselineText, 10) || 10;
      if (!Number.parseInt(dailyTargetText, 10)) {
        setDailyTargetText(String(defaultDailyTarget(baseline)));
      }
      const parsed = new Date(dateText);
      const today = new Date();
      if (Number.isNaN(parsed.getTime()) || parsed < new Date(today.getFullYear(), today.getMonth(), today.getDate())) {
        setDateText(addDaysYMD(today, 30));
      }
    }
  }

  async function handleSave() {
    const input = {
      displayName,
      quitMode,
      baselineCigsPerDay: Number.parseInt(baselineText.trim(), 10),
      cigsPerPack: Number.parseInt(cigsPerPackText.trim(), 10),
      packPriceNaira: Number.parseFloat(packPriceText.replace(/,/g, '').trim()),
      quitDate: dateText.trim(),
      dailyTargetCigs: quitMode === 'reduce' ? Number.parseInt(dailyTargetText.trim(), 10) : 0,
    };

    const validation = validateProfileInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await saveUserProfile(input);
      showFeedback({
        title: 'Profile updated',
        message: 'Your dashboard has adjusted to your plan.',
        tone: 'success',
      });
      router.back();
    } catch (error) {
      if (error instanceof ProfileValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Profile update failed', error);
        Alert.alert('Could not save changes', 'Please try again.');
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
        <TextField
          label="First name or nickname"
          value={displayName}
          onChangeText={(text) => {
            setDisplayName(text);
            if (errors.displayName) setErrors((e) => ({ ...e, displayName: undefined }));
          }}
          autoCapitalize="words"
          maxLength={40}
          error={errors.displayName}
        />

        <View style={styles.section}>
          <AppText variant="label">Quitting approach</AppText>
          <SelectableCard
            title="Quit right now"
            subtitle="Track smoke-free time from your quit date."
            icon="sunny-outline"
            selected={quitMode === 'quit_now'}
            onPress={() => handleModeChange('quit_now')}
          />
          <SelectableCard
            title="Cut down gradually"
            subtitle="Step down daily cigarettes toward a target quit date."
            icon="trending-down-outline"
            selected={quitMode === 'reduce'}
            onPress={() => handleModeChange('reduce')}
          />
          <SelectableCard
            title="Already smoke-free"
            subtitle="Maintain your quit progress and milestones."
            icon="ribbon-outline"
            selected={quitMode === 'already_quit'}
            onPress={() => handleModeChange('already_quit')}
          />
        </View>

        <Card>
          <TextField
            label="Baseline cigarettes per day"
            value={baselineText}
            onChangeText={(t) => setBaselineText(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            suffix="per day"
            error={errors.baselineCigsPerDay}
          />

          {quitMode === 'reduce' ? (
            <TextField
              label="Daily cigarette allowance"
              value={dailyTargetText}
              onChangeText={(t) => setDailyTargetText(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              suffix="max / day"
              error={errors.dailyTargetCigs}
            />
          ) : null}

          <TextField
            label="Cigarettes per pack"
            value={cigsPerPackText}
            onChangeText={(t) => setCigsPerPackText(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            suffix="per pack"
            error={errors.cigsPerPack}
          />

          <TextField
            label="Price per pack"
            prefix="₦"
            value={packPriceText}
            onChangeText={(t) => setPackPriceText(t.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            error={errors.packPriceNaira}
          />

          <TextField
            label={quitMode === 'reduce' ? 'Target quit date' : 'Quit date'}
            placeholder="YYYY-MM-DD"
            value={dateText}
            onChangeText={setDateText}
            autoCapitalize="none"
            autoCorrect={false}
            helper="Format: YYYY-MM-DD"
            error={errors.quitDate}
          />
        </Card>

        <Button label="Save changes" onPress={handleSave} loading={saving} />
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
  section: {
    gap: spacing.sm,
  },
});
