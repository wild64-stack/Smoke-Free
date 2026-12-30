import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  AppState,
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
import {
  clearActiveCravingSession,
  getActiveCravingSession,
  pauseActiveCravingSession,
  resumeActiveCravingSession,
  startActiveCravingSession,
} from '@/db/cravingSessionRepository';
import { listQuitReasons } from '@/db/reasonsRepository';
import { awardRewardIfNew } from '@/db/rewardsRepository';
import { REWARD_POINTS } from '@/domain/rewards';
import {
  type ActiveCravingSession,
  COPING_ACTIVITIES,
  ENCOURAGING_MESSAGES,
  type QuitReason,
  RESISTANCE_DURATION_PRESETS,
  computeSessionElapsedSeconds,
  computeSessionRemainingSeconds,
  formatCountdown,
  getBreathingPhaseAt,
  validateCustomDurationMinutes,
} from '@/domain/cravingSos';
import { COMMON_TRIGGERS, INTENSITY_LABELS } from '@/domain/logs';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { MIN_TOUCH_TARGET, fontFamily, iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type SosStage = 'intro' | 'context' | 'plan' | 'active' | 'confirm' | 'summary';

export default function CravingSosScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { showFeedback } = useFeedback();
  const { addCravingLog } = useLogs();

  const [stage, setStage] = useState<SosStage>('intro');
  const [intensity, setIntensity] = useState(3);
  const [trigger, setTrigger] = useState<string | null>(null);
  const [selectedMinutes, setSelectedMinutes] = useState<number>(5);
  const [customMinutesText, setCustomMinutesText] = useState('');
  const [durationError, setDurationError] = useState<string | null>(null);
  const [copingStrategy, setCopingStrategy] = useState<string>(COPING_ACTIVITIES[0].id);

  const [activeSession, setActiveSession] = useState<ActiveCravingSession | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [reasons, setReasons] = useState<QuitReason[]>([]);

  // Outcome confirmation (explicit selection required — never auto-assumed)
  const [outcomeChoice, setOutcomeChoice] = useState<'resisted' | 'smoked' | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSummary, setSavedSummary] = useState<{
    resisted: boolean;
    elapsedSeconds: number;
    copingStrategy: string;
    trigger: string | null;
  } | null>(null);

  // Restore any persisted active session on mount (survives app close / device restart)
  useEffect(() => {
    let mounted = true;
    Promise.all([getActiveCravingSession(db), listQuitReasons(db)])
      .then(([session, reasonRows]) => {
        if (!mounted) return;
        setReasons(reasonRows);
        if (session) {
          setActiveSession(session);
          setIntensity(session.intensity);
          setTrigger(session.trigger);
          setCopingStrategy(session.copingStrategy);
          setStage('active');
          setNow(new Date());
        }
      })
      .catch((error) => console.error('[SmokeFree] Failed to restore craving session', error));
    return () => {
      mounted = false;
    };
  }, [db]);

  // 1-second UI tick + immediate AppState foreground refresh while in active stage
  useEffect(() => {
    if (stage !== 'active') return;
    const id = setInterval(() => setNow(new Date()), 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [stage]);

  const elapsedSeconds = useMemo(
    () => (activeSession ? computeSessionElapsedSeconds(activeSession, now) : 0),
    [activeSession, now]
  );
  const remainingSeconds = useMemo(
    () => (activeSession ? computeSessionRemainingSeconds(activeSession, now) : 0),
    [activeSession, now]
  );
  const targetSeconds = activeSession?.targetDurationSeconds ?? selectedMinutes * 60;
  const countdownProgress =
    targetSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / targetSeconds)) : 1;
  const isPaused = Boolean(activeSession?.pausedAt);
  const timerDone = activeSession !== null && remainingSeconds === 0;

  const { phase, secondsRemainingInPhase } = getBreathingPhaseAt(elapsedSeconds);
  const selectedCoping =
    COPING_ACTIVITIES.find((c) => c.id === copingStrategy) ?? COPING_ACTIVITIES[0];
  const encouragement =
    ENCOURAGING_MESSAGES[Math.floor(elapsedSeconds / 30) % ENCOURAGING_MESSAGES.length];

  async function handleStartSession() {
    const minutes =
      customMinutesText.trim().length > 0
        ? Number.parseInt(customMinutesText.trim(), 10)
        : selectedMinutes;
    const check = validateCustomDurationMinutes(minutes);
    if (!check.valid) {
      setDurationError(check.error);
      return;
    }

    setDurationError(null);
    setSaving(true);
    try {
      const started = await startActiveCravingSession(db, {
        intensity,
        trigger,
        copingStrategy,
        targetDurationSeconds: check.seconds,
      });
      setActiveSession(started);
      setNow(new Date());
      setStage('active');
    } catch (error) {
      console.error('[SmokeFree] Failed to start craving session', error);
      Alert.alert('Could not start timer', 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePause() {
    if (!activeSession) return;
    try {
      const updated = activeSession.pausedAt
        ? await resumeActiveCravingSession(db, new Date())
        : await pauseActiveCravingSession(db, new Date());
      if (updated) {
        setActiveSession(updated);
        setNow(new Date());
      }
    } catch (error) {
      console.error('[SmokeFree] Failed to pause/resume session', error);
    }
  }

  function handleSafeExit() {
    if (stage === 'intro' || stage === 'summary') {
      router.back();
      return;
    }
    Alert.alert(
      'Leave Craving SOS?',
      activeSession
        ? 'Your active timer stays saved in the background if you keep it, or you can discard it.'
        : 'You can exit safely at any time.',
      activeSession
        ? [
            { text: 'Keep going', style: 'cancel' },
            { text: 'Keep timer & close', onPress: () => router.back() },
            {
              text: 'Discard timer',
              style: 'destructive',
              onPress: async () => {
                await clearActiveCravingSession(db).catch(() => {});
                router.back();
              },
            },
          ]
        : [
            { text: 'Stay', style: 'cancel' },
            { text: 'Exit', style: 'destructive', onPress: () => router.back() },
          ]
    );
  }

  async function handleSaveOutcome() {
    if (!outcomeChoice) {
      Alert.alert('Confirm outcome', 'Please select whether you resisted the craving or smoked.');
      return;
    }

    setSaving(true);
    try {
      const resisted = outcomeChoice === 'resisted';
      const finalElapsed = activeSession
        ? computeSessionElapsedSeconds(activeSession, new Date())
        : 0;

      const savedLog = await addCravingLog({
        intensity,
        resisted,
        trigger,
        copingStrategy,
        durationSeconds: Math.min(10_800, Math.max(0, finalElapsed)),
        targetDurationSeconds: targetSeconds,
        note: note.trim() || null,
      });
      await clearActiveCravingSession(db);
      setActiveSession(null);

      let earnedPoints = 0;
      if (resisted) {
        const res1 = await awardRewardIfNew(db, {
          eventKey: `craving_resisted:${savedLog.id}`,
          eventType: 'craving_resisted',
          title: 'Resisted a craving',
          points: REWARD_POINTS.cravingResisted,
        });
        if (res1.awarded) earnedPoints += REWARD_POINTS.cravingResisted;

        if (copingStrategy === 'Guided breathing') {
          const res2 = await awardRewardIfNew(db, {
            eventKey: `breathing_completed:${savedLog.id}`,
            eventType: 'breathing_completed',
            title: 'Completed guided breathing',
            points: REWARD_POINTS.breathingCompleted,
          });
          if (res2.awarded) earnedPoints += REWARD_POINTS.breathingCompleted;
        }
      }

      setSavedSummary({
        resisted,
        elapsedSeconds: finalElapsed,
        copingStrategy,
        trigger,
      });
      setStage('summary');
      showFeedback(
        resisted
          ? {
              title: earnedPoints > 0 ? `Craving resisted · +${earnedPoints} pts` : 'Craving resisted!',
              message: 'Experience saved to your craving journal.',
              tone: 'success',
            }
          : {
              title: 'Experience recorded honestly',
              message: 'No shame — logging helps you learn what works next time.',
              tone: 'gentle',
            }
      );
    } catch (error) {
      console.error('[SmokeFree] Failed to save craving outcome', error);
      Alert.alert('Could not save session', 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const stageStepMap: Record<SosStage, number> = {
    intro: 1,
    context: 2,
    plan: 3,
    active: 4,
    confirm: 5,
    summary: 6,
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.heroSurface }]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Minimal Sanctuary Header */}
        <View style={styles.header}>
          <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
            {stage === 'summary' ? 'SESSION SAVED' : `STEP ${stageStepMap[stage]} OF 5`}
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

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* STAGE 1: Intro */}
          {stage === 'intro' ? (
            <View style={styles.centeredStep}>
              <View style={styles.sanctuaryBadge}>
                <Ionicons name="leaf" size={iconSize.xl} color={colors.heroAccent} accessible={false} />
              </View>
              <AppText variant="title" color="heroText" style={styles.centerText}>
                Pause here for a moment
              </AppText>
              <AppText color="heroTextMuted" style={styles.centerText}>
                A craving feels urgent, yet you do not have to act on it right now. Name what you
                feel, pick a resistance timer and coping tool, and let the wave pass at your pace.
              </AppText>
              <View style={styles.softBox}>
                <AppText variant="caption" color="heroAccent" style={styles.centerText}>
                  Your craving timer stays accurate even if you lock your phone or switch apps, and
                  it will never reset your main smoke-free clock.
                </AppText>
              </View>
            </View>
          ) : null}

          {/* STAGE 2: Intensity & 10 Triggers */}
          {stage === 'context' ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                Intensity &amp; trigger
              </AppText>
              <AppText color="heroTextMuted">
                How strong is this craving? ({intensity}/5 — {INTENSITY_LABELS[intensity]})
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

              <AppText variant="label" color="heroText" style={styles.subHeading}>
                What triggered it? (optional)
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
                        variant="caption"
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

          {/* STAGE 3: Resistance Duration & 8 Coping Activities */}
          {stage === 'plan' ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                Resistance timer &amp; coping tool
              </AppText>

              <AppText variant="label" color="heroText">
                How long will you wait before deciding?
              </AppText>
              <View style={styles.chipWrap}>
                {RESISTANCE_DURATION_PRESETS.map((preset) => {
                  const selected =
                    customMinutesText.trim().length === 0 && selectedMinutes === preset.minutes;
                  return (
                    <Pressable
                      key={preset.minutes}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setSelectedMinutes(preset.minutes);
                        setCustomMinutesText('');
                        setDurationError(null);
                      }}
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
                        tabular
                        style={{ color: selected ? colors.heroSurface : colors.heroText }}
                      >
                        {preset.label}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.customRow}>
                <TextInput
                  accessibilityLabel="Custom resistance duration in minutes"
                  placeholder="Custom minutes (1–180)"
                  placeholderTextColor="rgba(191, 211, 198, 0.6)"
                  value={customMinutesText}
                  onChangeText={(t) => {
                    setCustomMinutesText(t.replace(/[^0-9]/g, ''));
                    setDurationError(null);
                  }}
                  keyboardType="number-pad"
                  style={[styles.customInput, { color: colors.heroText }]}
                />
              </View>
              {durationError ? (
                <AppText variant="caption" style={{ color: colors.coral }}>
                  {durationError}
                </AppText>
              ) : null}

              <AppText variant="label" color="heroText" style={styles.subHeading}>
                Choose a coping activity
              </AppText>
              <View style={styles.activityList}>
                {COPING_ACTIVITIES.map((activity) => {
                  const selected = copingStrategy === activity.id;
                  return (
                    <Pressable
                      key={activity.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected, checked: selected }}
                      onPress={() => setCopingStrategy(activity.id)}
                      style={[
                        styles.activityRow,
                        {
                          backgroundColor: selected
                            ? 'rgba(221, 235, 225, 0.22)'
                            : 'rgba(221, 235, 225, 0.08)',
                          borderColor: selected ? colors.heroAccent : 'transparent',
                        },
                      ]}
                    >
                      <Ionicons
                        name={activity.icon}
                        size={iconSize.md}
                        color={colors.heroAccent}
                        accessible={false}
                      />
                      <View style={styles.flex}>
                        <AppText variant="label" color="heroText">
                          {activity.label}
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

          {/* STAGE 4: Active Persisted Intervention */}
          {stage === 'active' ? (
            <View style={styles.centeredStep}>
              <AppText variant="heading" color="heroText" style={styles.centerText}>
                {timerDone ? 'Timer reached zero' : selectedCoping.label}
              </AppText>
              <AppText color="heroTextMuted" style={styles.centerText}>
                {timerDone
                  ? 'Confirm how the craving went whenever you are ready.'
                  : selectedCoping.id === 'Guided breathing'
                    ? phase.instruction
                    : selectedCoping.guidance}
              </AppText>

              {selectedCoping.id === 'Guided breathing' && !timerDone ? (
                <>
                  <BreathingCircle
                    phase={phase}
                    secondsRemainingInPhase={secondsRemainingInPhase}
                    running={!isPaused}
                  />
                  <AppText variant="metric" color="heroAccent" tabular>
                    {formatCountdown(remainingSeconds)} remaining
                  </AppText>
                </>
              ) : (
                <View style={styles.timerWrap}>
                  <CircularProgress
                    progress={countdownProgress}
                    size={200}
                    strokeWidth={10}
                    trackColor="rgba(221, 235, 225, 0.18)"
                    progressColor={timerDone ? colors.gold : colors.heroAccent}
                    accessibilityLabel={`Resistance countdown: ${formatCountdown(remainingSeconds)} remaining`}
                  >
                    <AppText variant="display" color="heroText" tabular>
                      {formatCountdown(remainingSeconds)}
                    </AppText>
                    <AppText variant="caption" color="heroTextMuted">
                      {timerDone ? 'confirm outcome' : isPaused ? 'paused' : 'remaining'}
                    </AppText>
                  </CircularProgress>
                </View>
              )}

              <View style={styles.softBox}>
                <AppText variant="caption" color="heroAccent" style={styles.centerText}>
                  {encouragement}
                </AppText>
              </View>

              {reasons.length > 0 ? (
                <View style={styles.softBox}>
                  <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
                    YOUR REASON TO QUIT
                  </AppText>
                  <AppText color="heroText">{reasons[0].reason}</AppText>
                </View>
              ) : null}

              {!timerDone ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleTogglePause}
                  style={styles.ghostPill}
                >
                  <Ionicons
                    name={isPaused ? 'play' : 'pause'}
                    size={iconSize.sm}
                    color={colors.heroAccent}
                    accessible={false}
                  />
                  <AppText variant="label" color="heroAccent">
                    {isPaused ? 'Resume timer' : 'Pause timer'}
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* STAGE 5: Explicit Outcome Confirmation */}
          {stage === 'confirm' ? (
            <View style={styles.stepBody}>
              <AppText variant="title" color="heroText">
                Confirm your outcome
              </AppText>
              <AppText color="heroTextMuted">
                Please confirm honestly how this craving went — we never assume success
                automatically.
              </AppText>

              <View style={styles.outcomeStack}>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: outcomeChoice === 'resisted',
                    checked: outcomeChoice === 'resisted',
                  }}
                  onPress={() => setOutcomeChoice('resisted')}
                  style={[
                    styles.outcomeCard,
                    {
                      backgroundColor:
                        outcomeChoice === 'resisted'
                          ? colors.heroAccent
                          : 'rgba(221, 235, 225, 0.1)',
                    },
                  ]}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={iconSize.md}
                    color={outcomeChoice === 'resisted' ? colors.heroSurface : colors.heroText}
                    accessible={false}
                  />
                  <View style={styles.flex}>
                    <AppText
                      variant="label"
                      style={{
                        color: outcomeChoice === 'resisted' ? colors.heroSurface : colors.heroText,
                      }}
                    >
                      I resisted the craving
                    </AppText>
                    <AppText
                      variant="caption"
                      style={{
                        color:
                          outcomeChoice === 'resisted' ? colors.heroSurface : colors.heroTextMuted,
                      }}
                    >
                      I stayed smoke-free through this urge.
                    </AppText>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{
                    selected: outcomeChoice === 'smoked',
                    checked: outcomeChoice === 'smoked',
                  }}
                  onPress={() => setOutcomeChoice('smoked')}
                  style={[
                    styles.outcomeCard,
                    {
                      backgroundColor:
                        outcomeChoice === 'smoked' ? colors.coral : 'rgba(221, 235, 225, 0.1)',
                    },
                  ]}
                >
                  <Ionicons
                    name="heart-outline"
                    size={iconSize.md}
                    color={outcomeChoice === 'smoked' ? colors.onCoral : colors.heroText}
                    accessible={false}
                  />
                  <View style={styles.flex}>
                    <AppText
                      variant="label"
                      style={{
                        color: outcomeChoice === 'smoked' ? colors.onCoral : colors.heroText,
                      }}
                    >
                      I smoked — log honestly
                    </AppText>
                    <AppText
                      variant="caption"
                      style={{
                        color:
                          outcomeChoice === 'smoked' ? colors.onCoral : colors.heroTextMuted,
                      }}
                    >
                      No shame. Honest records help you spot patterns and recover.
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
                  placeholder="What helped, or what will you try next time?"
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

          {/* STAGE 6: Experience Review Summary */}
          {stage === 'summary' && savedSummary ? (
            <View style={styles.centeredStep}>
              <View style={styles.sanctuaryBadge}>
                <Ionicons
                  name={savedSummary.resisted ? 'checkmark-circle' : 'heart'}
                  size={iconSize.xl}
                  color={savedSummary.resisted ? colors.gold : colors.coral}
                  accessible={false}
                />
              </View>
              <AppText variant="title" color="heroText" style={styles.centerText}>
                {savedSummary.resisted
                  ? 'You rode that craving out'
                  : 'Thank you for checking in honestly'}
              </AppText>
              <View style={styles.softBox}>
                <AppText variant="caption" color="heroAccent">
                  Coping tool: {savedSummary.copingStrategy}
                </AppText>
                <AppText variant="caption" color="heroTextMuted" tabular>
                  Time spent: {formatCountdown(savedSummary.elapsedSeconds)}
                  {savedSummary.trigger ? ` · Trigger: ${savedSummary.trigger}` : ''}
                </AppText>
              </View>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom Action Footer */}
        <View style={styles.footer}>
          {stage === 'context' || stage === 'plan' || stage === 'confirm' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (stage === 'context') setStage('intro');
                else if (stage === 'plan') setStage('context');
                else if (stage === 'confirm') setStage('active');
              }}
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
            onPress={() => {
              if (stage === 'intro') setStage('context');
              else if (stage === 'context') setStage('plan');
              else if (stage === 'plan') handleStartSession();
              else if (stage === 'active') setStage('confirm');
              else if (stage === 'confirm') handleSaveOutcome();
              else router.back();
            }}
            style={({ pressed }) => [
              styles.primaryBtn,
              {
                backgroundColor: colors.heroAccent,
                opacity: saving ? 0.6 : pressed ? 0.88 : 1,
              },
            ]}
          >
            <AppText variant="label" style={{ color: colors.heroSurface }}>
              {stage === 'intro'
                ? 'Start now'
                : stage === 'context'
                  ? 'Continue'
                  : stage === 'plan'
                    ? saving
                      ? 'Starting…'
                      : 'Start resistance timer'
                    : stage === 'active'
                      ? 'Confirm outcome'
                      : stage === 'confirm'
                        ? saving
                          ? 'Saving…'
                          : 'Save & finish'
                        : 'Done'}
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
  eyebrow: { letterSpacing: 1.2 },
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
  subHeading: {
    paddingTop: spacing.xs,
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
  },
  sanctuaryChip: {
    minHeight: MIN_TOUCH_TARGET - 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRow: {
    paddingTop: spacing.xs,
  },
  customInput: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.control,
    backgroundColor: 'rgba(221, 235, 225, 0.1)',
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.medium,
    fontSize: 15,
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
