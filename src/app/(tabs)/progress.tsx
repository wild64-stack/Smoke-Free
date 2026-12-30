import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { type SegmentOption, SegmentedControl } from '@/components/SegmentedControl';
import { StatCard } from '@/components/StatCard';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { useDatabase } from '@/db/DatabaseProvider';
import { listReductionTargetHistory } from '@/db/reductionRepository';
import { deleteSavingsGoal, listSavingsGoals } from '@/db/savingsRepository';
import {
  buildCalendarMonth,
  buildHealthTimeline,
  buildMonthlyTrend,
} from '@/domain/analytics';
import { formatMoney } from '@/domain/locale';
import { formatLogTimestamp } from '@/domain/logs';
import {
  type ReductionTargetRecord,
  computeReductionPlan,
  resolveTargetForDate,
} from '@/domain/reductionPlan';
import {
  type SavingsGoal,
  computeGoalProgress,
  computeSavingsBreakdown,
} from '@/domain/savings';
import { computeDashboardStats } from '@/domain/stats';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { MIN_TOUCH_TARGET, iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type ProgressTab = 'trends' | 'savings' | 'health';

const TAB_OPTIONS: readonly SegmentOption<ProgressTab>[] = [
  { value: 'trends', label: 'Trends' },
  { value: 'savings', label: 'Savings' },
  { value: 'health', label: 'Health' },
];

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export default function ProgressScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { settings } = useSettings();
  const { profile, saveUserProfile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();
  const { showFeedback } = useFeedback();

  const [activeTab, setActiveTab] = useState<ProgressTab>('trends');
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [targetHistory, setTargetHistory] = useState<ReductionTargetRecord[]>([]);
  const [updatingPlan, setUpdatingPlan] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([listSavingsGoals(db), listReductionTargetHistory(db)])
        .then(([goalRows, historyRows]) => {
          if (active) {
            setGoals(goalRows);
            setTargetHistory(historyRows);
          }
        })
        .catch((error) => console.error('[SmokeFree] Failed to load progress records', error));
      return () => {
        active = false;
      };
    }, [db])
  );

  const now = useMemo(() => new Date(), []);
  const stats = useMemo(
    () => (profile ? computeDashboardStats(profile, smokeLogs, cravingLogs, now) : null),
    [profile, smokeLogs, cravingLogs, now]
  );

  const monthlyTrend = useMemo(() => buildMonthlyTrend(smokeLogs, now), [smokeLogs, now]);
  const calendar = useMemo(() => {
    const fallback = stats?.dailyAllowance ?? 0;
    const lookup =
      profile?.quitMode === 'reduce' && targetHistory.length > 0
        ? (dateKey: string) => resolveTargetForDate(dateKey, targetHistory, fallback)
        : undefined;
    return buildCalendarMonth(smokeLogs, fallback, now, lookup);
  }, [smokeLogs, stats?.dailyAllowance, now, profile?.quitMode, targetHistory]);
  const reductionPlan = useMemo(
    () => (profile && profile.quitMode === 'reduce' ? computeReductionPlan(profile, now) : null),
    [profile, now]
  );
  const savings = useMemo(
    () => (profile && stats ? computeSavingsBreakdown(profile, stats.moneySavedKobo) : null),
    [profile, stats]
  );
  const healthTimeline = useMemo(
    () => buildHealthTimeline(stats?.smokeFreeDuration.totalMinutes ?? 0),
    [stats?.smokeFreeDuration.totalMinutes]
  );

  if (!profile || !stats || !savings) return null;

  const isReduce = stats.mode === 'reduce';
  const maxWeeklyTotal = Math.max(1, ...monthlyTrend.map((b) => b.totalCigarettes));

  async function handleStepDown(nextTarget: number) {
    if (!profile || nextTarget < 1) return;
    setUpdatingPlan(true);
    try {
      await saveUserProfile({
        displayName: profile.displayName,
        quitMode: 'reduce',
        baselineCigsPerDay: profile.baselineCigsPerDay,
        cigsPerPack: profile.cigsPerPack,
        packPriceNaira: profile.packPriceKobo / 100,
        quitDate: profile.quitDate,
        dailyTargetCigs: nextTarget,
      });
      const refreshed = await listReductionTargetHistory(db);
      setTargetHistory(refreshed);
      showFeedback({
        title: `Daily allowance updated to ${nextTarget}/day`,
        message: 'Earlier days keep their previous allowance in your history.',
        tone: 'success',
      });
    } catch (error) {
      console.error('[SmokeFree] Failed to step down allowance', error);
      Alert.alert('Could not update allowance', 'Please try again.');
    } finally {
      setUpdatingPlan(false);
    }
  }

  function confirmSwitchToSmokeFree() {
    if (!profile) return;
    Alert.alert(
      'Switch to Smoke-Free mode?',
      'Your smoke-free clock will start right now. All your past logs, cigarettes avoided, Naira savings, and badges will be preserved.',
      [
        { text: 'Not yet', style: 'cancel' },
        {
          text: 'Start Smoke-Free now',
          onPress: async () => {
            setUpdatingPlan(true);
            try {
              await saveUserProfile({
                displayName: profile.displayName,
                quitMode: 'quit_now',
                baselineCigsPerDay: profile.baselineCigsPerDay,
                cigsPerPack: profile.cigsPerPack,
                packPriceNaira: profile.packPriceKobo / 100,
                quitDate: new Date().toISOString(),
                dailyTargetCigs: 0,
              });
              showFeedback({
                title: 'Welcome to Smoke-Free mode!',
                message: 'Your smoke-free clock has started. All prior progress is preserved.',
                tone: 'success',
              });
            } catch (error) {
              console.error('[SmokeFree] Failed to switch to smoke-free', error);
              Alert.alert('Could not switch mode', 'Please try again.');
            } finally {
              setUpdatingPlan(false);
            }
          },
        },
      ]
    );
  }

  function confirmDeleteGoal(goal: SavingsGoal) {
    Alert.alert('Remove savings goal?', `Remove "${goal.title}" from your goals?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSavingsGoal(db, goal.id);
            setGoals((prev) => prev.filter((g) => g.id !== goal.id));
          } catch (error) {
            console.error('[SmokeFree] Failed to delete savings goal', error);
            Alert.alert('Could not remove goal', 'Please try again.');
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <SegmentedControl
        accessibilityLabel="Progress view"
        options={TAB_OPTIONS}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'trends' ? (
        <View style={styles.section}>
          <Button
            label={isReduce ? 'Log cigarette' : 'Log a slip'}
            icon="add-circle-outline"
            onPress={() => router.push('/log-smoke')}
          />

          {/* Weekly Activity */}
          <Card>
            <View style={styles.betweenRow}>
              <AppText variant="heading">Weekly activity</AppText>
              <AppText variant="caption" color="textMuted">
                Last 7 days
              </AppText>
            </View>
            <WeeklyBarChart data={stats.weeklySeries} mode={stats.mode} />
          </Card>

          {/* 4-Week Trend */}
          <Card>
            <View style={styles.betweenRow}>
              <AppText variant="heading">4-week trend</AppText>
              <AppText variant="caption" color="textMuted">
                Total cigarettes / week
              </AppText>
            </View>
            <View style={styles.trendList}>
              {monthlyTrend.map((bucket) => {
                const widthPct = Math.max(
                  6,
                  Math.round((bucket.totalCigarettes / maxWeeklyTotal) * 100)
                );
                return (
                  <View key={bucket.startDateKey} style={styles.trendRow}>
                    <AppText variant="caption" color="textMuted" style={styles.trendLabel}>
                      {bucket.label}
                    </AppText>
                    <View style={[styles.trendTrack, { backgroundColor: colors.surfaceMuted }]}>
                      <View
                        style={[
                          styles.trendFill,
                          {
                            width: `${bucket.totalCigarettes === 0 ? 0 : widthPct}%`,
                            backgroundColor: colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <AppText variant="caption" tabular style={styles.trendCount}>
                      {bucket.totalCigarettes}
                    </AppText>
                  </View>
                );
              })}
            </View>
          </Card>

          {/* Smoke-Free Calendar */}
          <Card>
            <View style={styles.betweenRow}>
              <AppText variant="heading">{calendar.monthTitle}</AppText>
              <AppText variant="caption" color="textMuted">
                {isReduce ? 'On-target days' : 'Smoke-free calendar'}
              </AppText>
            </View>
            <View style={styles.calendarGrid}>
              {WEEKDAY_HEADERS.map((letter, idx) => (
                <View key={`${letter}-${idx}`} style={styles.calendarCell}>
                  <AppText variant="caption" color="textSubtle">
                    {letter}
                  </AppText>
                </View>
              ))}
              {Array.from({ length: calendar.leadingBlanks }).map((_, i) => (
                <View key={`blank-${i}`} style={styles.calendarCell} />
              ))}
              {calendar.days.map((day) => {
                const bg =
                  day.status === 'future'
                    ? 'transparent'
                    : day.status === 'goal'
                      ? colors.primarySoft
                      : colors.coralSoft;
                const fg =
                  day.status === 'future'
                    ? colors.textSubtle
                    : day.status === 'goal'
                      ? colors.onPrimarySoft
                      : colors.onCoralSoft;
                return (
                  <View key={day.dateKey} style={styles.calendarCell}>
                    <View
                      style={[
                        styles.calendarDot,
                        {
                          backgroundColor: bg,
                          borderColor: day.isToday ? colors.primary : 'transparent',
                          borderWidth: day.isToday ? 1.5 : 0,
                        },
                      ]}
                    >
                      <AppText variant="caption" tabular style={{ color: fg }}>
                        {day.dayOfMonth}
                      </AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          </Card>

          {/* Personalised Gradual Reduction Plan (Mode A) */}
          {reductionPlan ? (
            <Card>
              <AppText variant="heading">Your gradual reduction plan</AppText>
              <AppText variant="caption" color="textMuted">
                Gradual reduction is a practical bridge toward quitting — quitting completely
                delivers the greatest health benefits.
              </AppText>
              <View style={styles.taperList}>
                {reductionPlan.steps.slice(0, 6).map((step) => (
                  <View
                    key={step.weekNumber}
                    style={[
                      styles.taperRow,
                      {
                        backgroundColor: step.isCurrent ? colors.surfaceMuted : 'transparent',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <AppText variant={step.isCurrent ? 'label' : 'body'}>
                      {step.label}
                    </AppText>
                    <AppText
                      variant="label"
                      tabular
                      color={step.isQuitWeek ? 'primary' : 'textMuted'}
                    >
                      {step.dailyTarget === 0 ? 'Smoke-free' : `${step.dailyTarget} / day`}
                    </AppText>
                  </View>
                ))}
              </View>
              <View style={styles.planActions}>
                {reductionPlan.nextStepTarget !== null && reductionPlan.nextStepTarget >= 1 ? (
                  <Button
                    label={`Step down to ${reductionPlan.nextStepTarget}/day`}
                    variant="secondary"
                    icon="trending-down-outline"
                    onPress={() => handleStepDown(reductionPlan.nextStepTarget!)}
                    loading={updatingPlan}
                  />
                ) : null}
                <Button
                  label="I'm ready to quit completely"
                  icon="sunny-outline"
                  onPress={confirmSwitchToSmokeFree}
                  disabled={updatingPlan}
                />
              </View>
            </Card>
          ) : null}

          {/* Recent Records */}
          {smokeLogs.length === 0 ? (
            <EmptyState
              icon="trending-up-outline"
              title="Your journey starts here"
              message="Log your first update when you're ready."
              tone="mint"
            />
          ) : (
            <View style={styles.list}>
              <SectionHeader
                title="Recent records"
                subtitle="Tap any entry to edit or delete it."
              />
              {smokeLogs.slice(0, 20).map((entry) => (
                <Pressable
                  key={entry.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/log-smoke', params: { id: String(entry.id) } })
                  }
                  style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
                >
                  <Card>
                    <View style={styles.recordRow}>
                      <View
                        style={[
                          styles.recordBadge,
                          {
                            backgroundColor: entry.isLapse
                              ? colors.coralSoft
                              : colors.surfaceMuted,
                          },
                        ]}
                      >
                        <AppText
                          variant="label"
                          tabular
                          style={{ color: entry.isLapse ? colors.onCoralSoft : colors.text }}
                        >
                          {entry.count}
                        </AppText>
                      </View>
                      <View style={styles.flex}>
                        <AppText variant="label">
                          {entry.count} cigarette{entry.count === 1 ? '' : 's'}
                          {entry.isLapse ? ' · Slip' : ''}
                        </AppText>
                        <AppText variant="caption" color="textMuted">
                          {formatLogTimestamp(entry.loggedAt)}
                          {entry.trigger ? ` · ${entry.trigger}` : ''}
                        </AppText>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={iconSize.sm}
                        color={colors.textSubtle}
                        accessible={false}
                      />
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {activeTab === 'savings' ? (
        <View style={styles.section}>
          <HeroCard>
            <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
              TOTAL ESTIMATED SAVINGS
            </AppText>
            <AppText variant="display" color="heroText" tabular>
              {formatMoney(savings.totalSavedKobo, settings.currency)}
            </AppText>
            <AppText variant="caption" color="heroTextMuted">
              From {stats.cigarettesAvoided.toLocaleString('en-NG')} cigarettes avoided at{' '}
              {formatMoney(profile.packPriceKobo, settings.currency)} per pack.
            </AppText>
          </HeroCard>

          <View style={styles.statRow}>
            <StatCard
              label="Weekly projection"
              value={formatMoney(savings.weeklyProjectedKobo, settings.currency)}
              icon="calendar-outline"
              accent="primary"
            />
            <StatCard
              label="Monthly projection"
              value={formatMoney(savings.monthlyProjectedKobo, settings.currency)}
              icon="wallet-outline"
              accent="gold"
            />
          </View>

          <Card variant="gold">
            <AppText variant="caption" color="onGoldSoft" style={styles.eyebrow}>
              ANNUALISED SMOKE-FREE SAVINGS
            </AppText>
            <AppText variant="title" color="onGoldSoft" tabular>
              {formatMoney(savings.annualProjectedKobo, settings.currency)} / year
            </AppText>
          </Card>

          <SectionHeader
            title="Savings goals"
            subtitle="Track what your smoke-free money can fund."
          />

          <Button
            label="Add savings goal"
            icon="add-circle-outline"
            onPress={() => router.push('/add-savings-goal')}
          />

          {goals.length === 0 ? (
            <EmptyState
              icon="wallet-outline"
              title="Give your savings a purpose"
              message="Create your first goal to watch your smoke-free savings bring it closer."
              tone="gold"
            />
          ) : (
            <View style={styles.list}>
              {goals.map((goal) => {
                const progress = computeGoalProgress(savings.totalSavedKobo, goal.targetKobo);
                return (
                  <Card key={goal.id}>
                    <View style={styles.betweenRow}>
                      <View style={styles.flex}>
                        <AppText variant="heading">{goal.title}</AppText>
                        <AppText variant="caption" color="textMuted" tabular>
                          Target: {formatMoney(goal.targetKobo, settings.currency)}
                        </AppText>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${goal.title}`}
                        onPress={() => confirmDeleteGoal(goal)}
                        style={styles.iconBtn}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={iconSize.sm}
                          color={colors.textSubtle}
                          accessible={false}
                        />
                      </Pressable>
                    </View>

                    <View style={[styles.goalTrack, { backgroundColor: colors.surfaceMuted }]}>
                      <View
                        style={[
                          styles.goalFill,
                          {
                            width: `${progress.percent}%`,
                            backgroundColor: progress.reached ? colors.gold : colors.primary,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.betweenRow}>
                      <AppText variant="caption" color={progress.reached ? 'primary' : 'textMuted'}>
                        {progress.reached
                          ? 'Goal reached!'
                          : `${formatMoney(progress.remainingKobo, settings.currency)} remaining`}
                      </AppText>
                      <AppText variant="label" tabular>
                        {progress.percent}%
                      </AppText>
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </View>
      ) : null}

      {activeTab === 'health' ? (
        <View style={styles.section}>
          <Card variant="tinted">
            <AppText variant="label" color="onPrimarySoft">
              General health recovery timeline
            </AppText>
            <AppText variant="caption" color="onPrimarySoft">
              These milestones summarise general population findings from smoking cessation
              research. They are educational and not personalised medical predictions.
            </AppText>
          </Card>

          {isReduce ? (
            <Card variant="outlined">
              <AppText variant="caption" color="textMuted">
                You are currently in gradual reduction mode. Timeline progress begins tracking once
                you switch to a smoke-free quit date.
              </AppText>
            </Card>
          ) : null}

          <View style={styles.timeline}>
            {healthTimeline.map((item, idx) => {
              const isLast = idx === healthTimeline.length - 1;
              return (
                <View key={item.id} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View
                      style={[
                        styles.timelineMarker,
                        {
                          backgroundColor: item.reached ? colors.primary : colors.surface,
                          borderColor: item.reached ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      {item.reached ? (
                        <Ionicons
                          name="checkmark"
                          size={14}
                          color={colors.onPrimary}
                          accessible={false}
                        />
                      ) : null}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.timelineLine,
                          { backgroundColor: item.reached ? colors.primary : colors.border },
                        ]}
                      />
                    ) : null}
                  </View>

                  <Card style={styles.timelineCard}>
                    <View style={styles.betweenRow}>
                      <AppText variant="label">{item.label}</AppText>
                      <AppText
                        variant="caption"
                        tabular
                        color={item.reached ? 'primary' : 'textMuted'}
                      >
                        {item.reached ? 'Reached' : `${Math.round(item.progress * 100)}%`}
                      </AppText>
                    </View>
                    <AppText variant="caption" color="textMuted">
                      {item.healthNote}
                    </AppText>
                    {!item.reached && item.progress > 0 ? (
                      <View style={[styles.goalTrack, { backgroundColor: colors.surfaceMuted }]}>
                        <View
                          style={[
                            styles.goalFill,
                            {
                              width: `${Math.round(item.progress * 100)}%`,
                              backgroundColor: colors.secondary,
                            },
                          ]}
                        />
                      </View>
                    ) : null}
                  </Card>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  list: { gap: spacing.sm },
  betweenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  eyebrow: { letterSpacing: 1.1 },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  trendList: { gap: spacing.sm, paddingTop: spacing.xs },
  trendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  trendLabel: { width: 56 },
  trendTrack: {
    flex: 1,
    height: 10,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  trendFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  trendCount: { width: 32, textAlign: 'right' },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: spacing.xs,
  },
  calendarCell: {
    width: '14.285%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  calendarDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taperList: { gap: spacing.xs, paddingTop: spacing.xs },
  planActions: { gap: spacing.sm, paddingTop: spacing.sm },
  taperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  recordBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: {
    minWidth: MIN_TOUCH_TARGET - 8,
    minHeight: MIN_TOUCH_TARGET - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalTrack: {
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  timeline: { gap: 0 },
  timelineRow: { flexDirection: 'row', gap: spacing.sm },
  timelineRail: { width: 24, alignItems: 'center' },
  timelineMarker: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    marginVertical: 2,
  },
  timelineCard: {
    flex: 1,
    marginBottom: spacing.sm,
  },
});
