import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BreathingCircle } from '@/components/BreathingCircle';
import { CircularProgress } from '@/components/CircularProgress';
import { useDatabase } from '@/db/DatabaseProvider';
import { listQuitReasons } from '@/db/reasonsRepository';
import {
  DEFAULT_BREATHING_SESSION_SECONDS,
  DISTRACTION_ACTIVITIES,
  FIVE_MINUTE_TIMER_SECONDS,
  type QuitReason,
  formatCountdown,
  getBreathingPhaseAt,
} from '@/domain/cravingSos';
import { COMMON_TRIGGERS, INTENSITY_LABELS } from '@/domain/logs';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { MIN_TOUCH_TARGET, fontFamily, iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const TOTAL_STEPS = 7;

export default function CravingSosScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { showFeedback } = useFeedback();
  const { addCravingLog } = useLogs();

  const [step, setStep] = useState(1);
  const [startedAtMs] = useState(() => Date.now());
  const [intensity, setIntensity] = useState(3);
  const [trigger, setTrigger] = useState<string | null>(null);

  // Step 4: Guided breathing state
  const [breathElapsed, setBreathElapsed] = useState(0);
  const [breathRunning, setBreathRunning] = useState(true);

  // Step 5: Five-minute countdown state
  const [countdownRemaining, setCountdownRemaining] = useState(FIVE_MINUTE_TIMER_SECONDS);
  const [countdownRunning, setCountdownRunning] = useState(true);

  // Step 6: Distractions & personal reasons
  const [checkedActivities, setCheckedActivities] = useState<string[]>([]);
  const [reasons, setReasons] = useState<QuitReason[]>([]);

  // Step 7: Completion & reflection
  const [resisted, setResisted] = useState(true);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    listQuitReasons(db)
      .then((rows) => {
        if (active) setReasons(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [db]);

  // Step 4 breathing tick
  useEffect(() => {
    if (step !== 4 || !breathRunning) return;
    const id = setInterval(() => {
      setBreathElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [step, breathRunning]);

  // Step 5 five-minute countdown tick
  useEffect(() => {
    if (step !== 5 || !countdownRunning) return;
    const id = setInterval(() => {
      setCountdownRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [step, countdownRunning]);

  const { phase, secondsRemainingInPhase } = getBreathingPhaseAt(breathElapsed);
  const breathRemaining = Math.max(0, DEFAULT_BREATHING_SESSION_SECONDS - breathElapsed);
  const countdownProgress = 1 - countdownRemaining / FIVE_MINUTE_TIMER_SECONDS;

  function handleSafeExit() {
    if (step <= 1) {
      router.back();
      return;
    }
    Alert.alert(
      'Leave Craving SOS?',
      'You can exit safely at any time. Your unfinished session will not be saved.',
      [
        { text: 'Stay here', style: 'cancel' },
        { text: 'Exit', style: 'destructive', onPress: () => router.back() },
      ]
    );
  }

  function toggleActivity(id: string) {
    setCheckedActivities((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleFinish() {
    setSaving(true);
    try {
      const elapsedSeconds = Math.min(7200, Math.max(1, Math.round((Date.now() - startedAtMs) / 1000)));
      await addCravingLog({
        intensity,
        resisted,
        trigger,
        durationSeconds: elapsedSeconds,
        note: note.trim() || null,
      });
      showFeedback(
        resisted
          ? {
              title: 'Well done riding that out',
              message: 'Your Craving SOS session has been saved.',
              tone: 'success',
            }
          : {
              title: 'Session saved',
              message: 'Thank you for checking in honestly. Keep moving forward.',
              tone: 'gentle',
            }
      );
      router.back();
    } catch (error) {
      console.error('[SmokeFree] Failed to save Craving SOS session', error);
      Alert.alert('Could not save session', 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.heroSurface }]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Minimal sanctuary header */}
        <View style={styles.header}>
          <AppText variant="caption" color="heroAccent" style={styles.stepLabel}>
            STEP {step} OF {TOTAL_STEPS}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit Craving SOS"
            onPress={handleSafeExit}
            style={styles.exitBtn}
          >
            <Ionicons name="close" size={iconSize.md} color={colors.heroText} accessible={false} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* STEP 1: Introduction */}
          {step === 1 ? (
            <View style={styles.centeredStep}>
              <View style={styles.sanctuaryBadge}>
                <Ionicons name="leaf" size={iconSize.xl} color={colors.heroAccent} accessible={false} />
              </View>
              <AppText variant="title" color="heroText" style={styles.centerText}>
                Pause here for a moment
              </AppText>
              <AppText color="heroTextMuted" style={styles.centerText}>
                A craving feels urgent, yet you do not have to act on it right now. Together we will
                slow your breathing, give the urge space, and choose your next calm step.
              </AppText>
              <View style={styles.softBox}>
                <AppText variant="caption" color="heroAccent" style={styles.centerText}>
                  Every craving is different. This guided flow is here to support you at your own
                  pace — you can pause or exit safely at any point.
                </AppText>
              </View>
            </View>
          ) : null}

          {/* STEP 2: Craving Intensity */}
          {step === 2 ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                How strong is this craving?
              </AppText>
              <AppText color="heroTextMuted">
                Naming the intensity helps you observe it rather than be pulled by it.
              </AppText>

              <View style={styles.intensityCenter}>
                <AppText variant="display" color="heroAccent" tabular>
                  {intensity} / 5
                </AppText>
                <AppText variant="heading" color="heroText">
                  {INTENSITY_LABELS[intensity]}
                </AppText>
              </View>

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
                        styles.levelPill,
                        {
                          backgroundColor: selected
                            ? colors.heroAccent
                            : 'rgba(221, 235, 225, 0.12)',
                        },
                      ]}
                    >
                      <AppText
                        variant="label"
                        tabular
                        style={{ color: selected ? colors.heroSurface : colors.heroText }}
                      >
                        {level}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* STEP 3: Trigger Identification */}
          {step === 3 ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                What sparked this moment?
              </AppText>
              <AppText color="heroTextMuted">
                Optional — spotting triggers makes them easier to prepare for next time.
              </AppText>

              <View style={styles.chipWrap}>
                {COMMON_TRIGGERS.map((item) => {
                  const selected = trigger === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setTrigger((prev) => (prev === item ? null : item))}
                      style={[
                        styles.sanctuaryChip,
                        {
                          backgroundColor: selected
                            ? colors.heroAccent
                            : 'rgba(221, 235, 225, 0.12)',
                        },
                      ]}
                    >
                      <AppText
                        variant="label"
                        style={{ color: selected ? colors.heroSurface : colors.heroText }}
                      >
                        {item}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* STEP 4: Guided Breathing */}
          {step === 4 ? (
            <View style={styles.centeredStep}>
              <AppText variant="heading" color="heroText" style={styles.centerText}>
                Follow the circle
              </AppText>
              <AppText color="heroTextMuted" style={styles.centerText}>
                {phase.instruction}
              </AppText>

              <BreathingCircle
                phase={phase}
                secondsRemainingInPhase={secondsRemainingInPhase}
                running={breathRunning}
              />

              <AppText variant="caption" color="heroTextMuted" tabular>
                {breathRemaining > 0
                  ? `Session remaining: ${formatCountdown(breathRemaining)}`
                  : '5 cycles complete — keep breathing as long as you wish'}
              </AppText>

              <Pressable
                accessibilityRole="button"
                onPress={() => setBreathRunning((r) => !r)}
                style={styles.ghostPill}
              >
                <Ionicons
                  name={breathRunning ? 'pause' : 'play'}
                  size={iconSize.sm}
                  color={colors.heroAccent}
                  accessible={false}
                />
                <AppText variant="label" color="heroAccent">
                  {breathRunning ? 'Pause breathing' : 'Resume breathing'}
                </AppText>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 5: Five-Minute Countdown */}
          {step === 5 ? (
            <View style={styles.centeredStep}>
              <AppText variant="title" color="heroText" style={styles.centerText}>
                Give it five minutes
              </AppText>
              <AppText color="heroTextMuted" style={styles.centerText}>
                Delaying gives your mind space to settle. Notice how the wave shifts as time
                passes.
              </AppText>

              <View style={styles.timerWrap}>
                <CircularProgress
                  progress={countdownProgress}
                  size={200}
                  strokeWidth={10}
                  trackColor="rgba(221, 235, 225, 0.18)"
                  progressColor={colors.heroAccent}
                  accessibilityLabel={`Five-minute delay timer: ${formatCountdown(countdownRemaining)} remaining`}
                >
                  <AppText variant="display" color="heroText" tabular>
                    {formatCountdown(countdownRemaining)}
                  </AppText>
                  <AppText variant="caption" color="heroTextMuted">
                    {countdownRemaining === 0
                      ? '5 minutes complete'
                      : countdownRunning
                        ? 'delaying'
                        : 'paused'}
                  </AppText>
                </CircularProgress>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => setCountdownRunning((r) => !r)}
                style={styles.ghostPill}
              >
                <Ionicons
                  name={countdownRunning ? 'pause' : 'play'}
                  size={iconSize.sm}
                  color={colors.heroAccent}
                  accessible={false}
                />
                <AppText variant="label" color="heroAccent">
                  {countdownRunning ? 'Pause timer' : 'Resume timer'}
                </AppText>
              </Pressable>
            </View>
          ) : null}

          {/* STEP 6: Alternative Distraction Activities */}
          {step === 6 ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                Shift your focus
              </AppText>
              <AppText color="heroTextMuted">
                Pick one small action to occupy your hands and attention for the next few minutes.
              </AppText>

              {reasons.length > 0 ? (
                <View style={styles.softBox}>
                  <AppText variant="caption" color="heroAccent" style={styles.stepLabel}>
                    REMEMBER YOUR WHY
                  </AppText>
                  <AppText color="heroText">{reasons[0].reason}</AppText>
                </View>
              ) : null}

              <View style={styles.activityList}>
                {DISTRACTION_ACTIVITIES.map((activity) => {
                  const checked = checkedActivities.includes(activity.id);
                  return (
                    <Pressable
                      key={activity.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      onPress={() => toggleActivity(activity.id)}
                      style={[
                        styles.activityRow,
                        {
                          backgroundColor: checked
                            ? 'rgba(221, 235, 225, 0.22)'
                            : 'rgba(221, 235, 225, 0.08)',
                          borderColor: checked ? colors.heroAccent : 'transparent',
                        },
                      ]}
                    >
                      <Ionicons
                        name={checked ? 'checkmark-circle' : activity.icon}
                        size={iconSize.md}
                        color={colors.heroAccent}
                        accessible={false}
                      />
                      <View style={styles.flex}>
                        <AppText variant="label" color="heroText">
                          {activity.title}
                        </AppText>
                        <AppText variant="caption" color="heroTextMuted">
                          {activity.subtitle}
                        </AppText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* STEP 7: Completion & Reflection */}
          {step === 7 ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                How are you feeling now?
              </AppText>
              <AppText color="heroTextMuted">
                Showing up for yourself in a hard moment is progress, whatever happened next.
              </AppText>

              <View style={styles.outcomeStack}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: resisted, checked: resisted }}
                  onPress={() => setResisted(true)}
                  style={[
                    styles.outcomeCard,
                    {
                      backgroundColor: resisted
                        ? colors.heroAccent
                        : 'rgba(221, 235, 225, 0.1)',
                    },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={iconSize.md}
                    color={resisted ? colors.heroSurface : colors.heroText}
                    accessible={false}
                  />
                  <View style={styles.flex}>
                    <AppText
                      variant="label"
                      style={{ color: resisted ? colors.heroSurface : colors.heroText }}
                    >
                      I rode the craving out
                    </AppText>
                    <AppText
                      variant="caption"
                      style={{
                        color: resisted ? colors.heroSurface : colors.heroTextMuted,
                      }}
                    >
                      I stayed on track through this urge.
                    </AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ selected: !resisted, checked: !resisted }}
                  onPress={() => setResisted(false)}
                  style={[
                    styles.outcomeCard,
                    {
                      backgroundColor: !resisted
                        ? colors.coral
                        : 'rgba(221, 235, 225, 0.1)',
                    },
                  ]}
                >
                  <Ionicons
                    name="heart-outline"
                    size={iconSize.md}
                    color={!resisted ? colors.onCoral : colors.heroText}
                    accessible={false}
                  />
                  <View style={styles.flex}>
                    <AppText
                      variant="label"
                      style={{ color: !resisted ? colors.onCoral : colors.heroText }}
                    >
                      I smoked — and I&apos;m moving forward
                    </AppText>
                    <AppText
                      variant="caption"
                      style={{
                        color: !resisted ? colors.onCoral : colors.heroTextMuted,
                      }}
                    >
                      No shame. Logging honestly helps you learn what works.
                    </AppText>
                  </View>
                </Pressable>
              </View>

              <View style={styles.noteWrap}>
                <AppText variant="label" color="heroText">
                  Reflection note (optional)
                </AppText>
                <TextInput
                  accessibilityLabel="Reflection note"
                  placeholder="What helped most during this session?"
                  placeholderTextColor="rgba(191, 211, 198, 0.6)"
                  value={note}
                  onChangeText={setNote}
                  multiline
                  numberOfLines={3}
                  maxLength={240}
                  style={[styles.noteInput, { color: colors.heroText }]}
                />
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom navigation controls */}
        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setStep((s) => Math.max(1, s - 1))}
              disabled={saving}
              style={styles.backBtn}
            >
              <AppText variant="label" color="heroText">
                Back
              </AppText>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={step < TOTAL_STEPS ? () => setStep((s) => s + 1) : handleFinish}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: colors.heroAccent,
                opacity: saving ? 0.6 : pressed ? 0.88 : 1,
              },
            ]}
          >
            <AppText variant="label" style={{ color: colors.heroSurface }}>
              {step === 1
                ? 'Begin'
                : step < TOTAL_STEPS
                  ? 'Continue'
                  : saving
                    ? 'Saving…'
                    : 'Save & finish'}
            </AppText>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  stepLabel: {
    letterSpacing: 1.2,
  },
  exitBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  centeredStep: {
    alignItems: 'center',
    gap: spacing.md,
  },
  stepBody: {
    gap: spacing.md,
  },
  centerText: {
    textAlign: 'center',
  },
  sanctuaryBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(221, 235, 225, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  softBox: {
    backgroundColor: 'rgba(221, 235, 225, 0.1)',
    borderRadius: radius.card,
    padding: spacing.md,
    gap: spacing.xs,
    width: '100%',
  },
  intensityCenter: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xs,
  },
  intensityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  levelPill: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  sanctuaryChip: {
    minHeight: MIN_TOUCH_TARGET - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostPill: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(221, 235, 225, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timerWrap: {
    paddingVertical: spacing.md,
  },
  activityList: {
    gap: spacing.sm,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  outcomeStack: {
    gap: spacing.sm,
  },
  outcomeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.card,
    minHeight: MIN_TOUCH_TARGET + 12,
  },
  noteWrap: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  noteInput: {
    minHeight: 84,
    borderRadius: radius.control,
    backgroundColor: 'rgba(221, 235, 225, 0.1)',
    padding: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  footer: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.sm,
  },
  backBtn: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: 'rgba(221, 235, 225, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 2,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
