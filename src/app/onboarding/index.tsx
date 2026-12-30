import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { HeroCard } from '@/components/HeroCard';
import { SelectableCard } from '@/components/SelectableCard';
import { StepProgressBar } from '@/components/StepProgressBar';
import { TextField } from '@/components/TextField';
import { ProfileValidationError } from '@/db/profileRepository';
import { formatMoney } from '@/domain/locale';
import {
  type ProfileValidationErrors,
  type QuitMode,
  addDaysYMD,
  defaultDailyTarget,
  estimateSpendKobo,
  formatDateYMD,
  validateProfileInput,
} from '@/domain/profile';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { iconSize, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const TOTAL_STEPS = 4; // Steps 1..4 after welcome (step 0)

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const { saveUserProfile } = useProfile();

  const [step, setStep] = useState(0);
  const [displayName, setDisplayName] = useState('');
  const [quitMode, setQuitMode] = useState<QuitMode>('quit_now');
  const [baselineText, setBaselineText] = useState('10');
  const [cigsPerPackText, setCigsPerPackText] = useState('20');
  const [packPriceText, setPackPriceText] = useState('1500');
  const [dailyTargetText, setDailyTargetText] = useState('8');
  const [dateText, setDateText] = useState(() => formatDateYMD(new Date()));
  const [errors, setErrors] = useState<ProfileValidationErrors>({});
  const [saving, setSaving] = useState(false);

  const today = useMemo(() => new Date(), []);

  function selectMode(mode: QuitMode) {
    setQuitMode(mode);
    setErrors({});
    if (mode === 'reduce') {
      const baseline = Number.parseInt(baselineText, 10);
      setDailyTargetText(String(defaultDailyTarget(Number.isNaN(baseline) ? 10 : baseline)));
      setDateText(addDaysYMD(today, 30));
    } else if (mode === 'already_quit') {
      setDateText(addDaysYMD(today, -1));
    } else {
      setDateText(formatDateYMD(today));
    }
  }

  function buildInput() {
    const baseline = Number.parseInt(baselineText.trim(), 10);
    const cigsPerPack = Number.parseInt(cigsPerPackText.trim(), 10);
    const packPriceNaira = Number.parseFloat(packPriceText.replace(/,/g, '').trim());
    const dailyTarget = Number.parseInt(dailyTargetText.trim(), 10);

    return {
      displayName,
      quitMode,
      baselineCigsPerDay: baseline,
      cigsPerPack,
      packPriceNaira,
      quitDate: quitMode === 'quit_now' ? new Date().toISOString() : dateText.trim(),
      dailyTargetCigs: quitMode === 'reduce' ? dailyTarget : 0,
    };
  }

  function handleNext() {
    const validation = validateProfileInput(buildInput());

    if (step === 1) {
      if (!validation.valid && validation.errors.displayName) {
        setErrors({ displayName: validation.errors.displayName });
        return;
      }
    }

    if (step === 3) {
      if (!validation.valid) {
        const stepErrors: ProfileValidationErrors = {};
        if (validation.errors.baselineCigsPerDay) {
          stepErrors.baselineCigsPerDay = validation.errors.baselineCigsPerDay;
        }
        if (validation.errors.cigsPerPack) {
          stepErrors.cigsPerPack = validation.errors.cigsPerPack;
        }
        if (validation.errors.packPriceNaira) {
          stepErrors.packPriceNaira = validation.errors.packPriceNaira;
        }
        if (validation.errors.dailyTargetCigs) {
          stepErrors.dailyTargetCigs = validation.errors.dailyTargetCigs;
        }
        if (Object.keys(stepErrors).length > 0) {
          setErrors(stepErrors);
          return;
        }
      }
    }

    setErrors({});
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  }

  async function handleComplete() {
    const input = buildInput();
    const validation = validateProfileInput(input);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await saveUserProfile(input);
    } catch (error) {
      if (error instanceof ProfileValidationError) {
        setErrors(error.errors);
      } else {
        console.error('[SmokeFree] Onboarding save failed', error);
        Alert.alert('Could not save profile', 'Please check your details and try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  const previewBaseline = Number.parseInt(baselineText, 10) || 0;
  const previewPackSize = Number.parseInt(cigsPerPackText, 10) || 20;
  const previewPriceKobo = Math.round((Number.parseFloat(packPriceText.replace(/,/g, '')) || 0) * 100);
  const monthlyEstimate = estimateSpendKobo(previewBaseline, previewPackSize, previewPriceKobo, 30);
  const yearlyEstimate = estimateSpendKobo(previewBaseline, previewPackSize, previewPriceKobo, 365);

  const datePresets =
    quitMode === 'already_quit'
      ? [
          { label: 'Today', value: formatDateYMD(today) },
          { label: 'Yesterday', value: addDaysYMD(today, -1) },
          { label: '1 week ago', value: addDaysYMD(today, -7) },
          { label: '1 month ago', value: addDaysYMD(today, -30) },
        ]
      : [
          { label: 'In 2 weeks', value: addDaysYMD(today, 14) },
          { label: 'In 1 month', value: addDaysYMD(today, 30) },
          { label: 'In 2 months', value: addDaysYMD(today, 60) },
          { label: 'In 3 months', value: addDaysYMD(today, 90) },
        ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {step > 0 ? (
          <View style={styles.topBar}>
            <StepProgressBar currentStep={step} totalSteps={TOTAL_STEPS} />
            <AppText variant="caption" color="textMuted">
              Step {step} of {TOTAL_STEPS}
            </AppText>
          </View>
        ) : null}

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 ? (
            <View style={styles.section}>
              <HeroCard style={styles.welcomeHero}>
                <View style={styles.welcomeBadge}>
                  <Ionicons name="leaf" size={iconSize.lg} color={colors.heroAccent} accessible={false} />
                </View>
                <AppText variant="display" color="heroText">
                  SmokeFree
                </AppText>
                <AppText variant="heading" color="heroAccent">
                  Quit at your pace. Celebrate every victory.
                </AppText>
                <AppText color="heroTextMuted">
                  A calm, offline companion to help you understand your habits, ride out cravings,
                  and see every Naira and day you reclaim.
                </AppText>
              </HeroCard>

              <Card>
                <View style={styles.benefitRow}>
                  <Ionicons name="shield-checkmark-outline" size={iconSize.md} color={colors.primary} accessible={false} />
                  <View style={styles.flex}>
                    <AppText variant="label">Private &amp; offline-first</AppText>
                    <AppText variant="caption" color="textMuted">
                      Your records stay securely on this device.
                    </AppText>
                  </View>
                </View>
                <View style={styles.benefitRow}>
                  <Ionicons name="heart-outline" size={iconSize.md} color={colors.primary} accessible={false} />
                  <View style={styles.flex}>
                    <AppText variant="label">Supportive, never judgmental</AppText>
                    <AppText variant="caption" color="textMuted">
                      Log slips honestly without losing your lifetime achievements.
                    </AppText>
                  </View>
                </View>
              </Card>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.section}>
              <AppText variant="title">What should we call you?</AppText>
              <AppText color="textMuted">
                We use your first name or nickname to keep your daily check-ins personal.
              </AppText>
              <TextField
                label="First name or nickname"
                placeholder="e.g. Tunde"
                value={displayName}
                onChangeText={(text) => {
                  setDisplayName(text);
                  if (errors.displayName) setErrors({});
                }}
                autoCapitalize="words"
                autoCorrect={false}
                maxLength={40}
                returnKeyType="next"
                onSubmitEditing={handleNext}
                error={errors.displayName}
              />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.section}>
              <AppText variant="title">How would you like to begin?</AppText>
              <AppText color="textMuted">
                You can adjust your approach at any time in your profile.
              </AppText>

              <View style={styles.cardStack} accessibilityRole="radiogroup">
                <SelectableCard
                  title="Quit right now"
                  subtitle="Start your smoke-free clock today and track every hour you stay clear."
                  icon="sunny-outline"
                  selected={quitMode === 'quit_now'}
                  onPress={() => selectMode('quit_now')}
                />
                <SelectableCard
                  title="Cut down gradually"
                  subtitle="Lower your daily cigarettes step by step toward a target quit date."
                  icon="trending-down-outline"
                  selected={quitMode === 'reduce'}
                  onPress={() => selectMode('reduce')}
                />
                <SelectableCard
                  title="Already smoke-free"
                  subtitle="Record the date you quit and keep building on your progress."
                  icon="ribbon-outline"
                  selected={quitMode === 'already_quit'}
                  onPress={() => selectMode('already_quit')}
                />
              </View>

              {quitMode === 'reduce' ? (
                <Card variant="tinted">
                  <AppText variant="caption" color="onPrimarySoft">
                    Cutting down is a practical bridge toward quitting. Quitting completely brings
                    the greatest health benefits, so we&apos;ll help you work toward a clear quit
                    date.
                  </AppText>
                </Card>
              ) : null}
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.section}>
              <AppText variant="title">Tell us your usual baseline</AppText>
              <AppText color="textMuted">
                This helps calculate cigarettes avoided and your estimated Naira savings.
              </AppText>

              <TextField
                label={
                  quitMode === 'already_quit'
                    ? 'Cigarettes smoked per day before quitting'
                    : 'Cigarettes smoked per day right now'
                }
                value={baselineText}
                onChangeText={(text) => {
                  setBaselineText(text.replace(/[^0-9]/g, ''));
                  if (errors.baselineCigsPerDay) setErrors((e) => ({ ...e, baselineCigsPerDay: undefined }));
                }}
                keyboardType="number-pad"
                suffix="per day"
                error={errors.baselineCigsPerDay}
              />

              {quitMode === 'reduce' ? (
                <TextField
                  label="Starting daily allowance"
                  helper="A realistic daily target to begin stepping down from your baseline."
                  value={dailyTargetText}
                  onChangeText={(text) => {
                    setDailyTargetText(text.replace(/[^0-9]/g, ''));
                    if (errors.dailyTargetCigs) setErrors((e) => ({ ...e, dailyTargetCigs: undefined }));
                  }}
                  keyboardType="number-pad"
                  suffix="max / day"
                  error={errors.dailyTargetCigs}
                />
              ) : null}

              <TextField
                label="Cigarettes in one pack"
                value={cigsPerPackText}
                onChangeText={(text) => {
                  setCigsPerPackText(text.replace(/[^0-9]/g, ''));
                  if (errors.cigsPerPack) setErrors((e) => ({ ...e, cigsPerPack: undefined }));
                }}
                keyboardType="number-pad"
                suffix="per pack"
                error={errors.cigsPerPack}
              />

              <TextField
                label="Average price per pack"
                prefix="₦"
                value={packPriceText}
                onChangeText={(text) => {
                  setPackPriceText(text.replace(/[^0-9.]/g, ''));
                  if (errors.packPriceNaira) setErrors((e) => ({ ...e, packPriceNaira: undefined }));
                }}
                keyboardType="decimal-pad"
                helper="Estimated in Nigerian Naira (NGN)."
                error={errors.packPriceNaira}
              />
            </View>
          ) : null}

          {step === 4 ? (
            <View style={styles.section}>
              <AppText variant="title">
                {quitMode === 'quit_now'
                  ? 'Ready to start your clock?'
                  : quitMode === 'already_quit'
                    ? 'When did you quit?'
                    : 'Choose your target quit date'}
              </AppText>

              {quitMode === 'quit_now' ? (
                <AppText color="textMuted">
                  Your smoke-free timer will begin the moment you tap Start my journey.
                </AppText>
              ) : (
                <>
                  <AppText color="textMuted">
                    {quitMode === 'already_quit'
                      ? 'Pick a quick option or enter the date in YYYY-MM-DD format.'
                      : 'Setting a target date gives your gradual reduction a clear destination.'}
                  </AppText>

                  <View style={styles.chipRow}>
                    {datePresets.map((preset) => (
                      <Chip
                        key={preset.label}
                        label={preset.label}
                        selected={dateText === preset.value}
                        onPress={() => {
                          setDateText(preset.value);
                          setErrors((e) => ({ ...e, quitDate: undefined }));
                        }}
                      />
                    ))}
                  </View>

                  <TextField
                    label={quitMode === 'already_quit' ? 'Quit date' : 'Target quit date'}
                    placeholder="YYYY-MM-DD"
                    value={dateText}
                    onChangeText={(text) => {
                      setDateText(text);
                      if (errors.quitDate) setErrors((e) => ({ ...e, quitDate: undefined }));
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    helper="Format: YYYY-MM-DD (e.g. 2026-12-29)"
                    error={errors.quitDate}
                  />
                </>
              )}

              <HeroCard>
                <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
                  ESTIMATED SAVINGS WHEN SMOKE-FREE
                </AppText>
                <View style={styles.estimateRow}>
                  <View style={styles.flex}>
                    <AppText variant="caption" color="heroTextMuted">
                      Per month
                    </AppText>
                    <AppText variant="metric" color="heroText" tabular>
                      {formatMoney(monthlyEstimate, settings.currency)}
                    </AppText>
                  </View>
                  <View style={styles.flex}>
                    <AppText variant="caption" color="heroTextMuted">
                      Per year
                    </AppText>
                    <AppText variant="metric" color="heroText" tabular>
                      {formatMoney(yearlyEstimate, settings.currency)}
                    </AppText>
                  </View>
                </View>
                <AppText variant="caption" color="heroTextMuted">
                  Based on {previewBaseline} cigarette{previewBaseline === 1 ? '' : 's'}/day at{' '}
                  {formatMoney(previewPriceKobo, settings.currency)} per pack of {previewPackSize}.
                </AppText>
              </HeroCard>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
          {step === 0 ? (
            <Button label="Get started" onPress={() => setStep(1)} icon="arrow-forward" />
          ) : (
            <View style={styles.footerRow}>
              <View style={styles.backBtn}>
                <Button
                  label="Back"
                  variant="secondary"
                  onPress={() => {
                    setErrors({});
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  disabled={saving}
                />
              </View>
              <View style={styles.nextBtn}>
                {step < TOTAL_STEPS ? (
                  <Button label="Continue" onPress={handleNext} />
                ) : (
                  <Button
                    label="Start my journey"
                    onPress={handleComplete}
                    loading={saving}
                  />
                )}
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  topBar: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.xs,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  section: {
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  welcomeHero: {
    paddingVertical: spacing.xl,
  },
  welcomeBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(221, 235, 225, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  cardStack: {
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  eyebrow: {
    letterSpacing: 1.1,
  },
  estimateRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  footer: {
    padding: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  backBtn: {
    flex: 1,
  },
  nextBtn: {
    flex: 2,
  },
});
