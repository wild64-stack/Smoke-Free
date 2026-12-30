import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CircularProgress } from '@/components/CircularProgress';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { StatCard } from '@/components/StatCard';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { useDatabase } from '@/db/DatabaseProvider';
import { getCheckinForDate } from '@/db/checkinsRepository';
import { awardRewardIfNew, getTotalLedgerPoints } from '@/db/rewardsRepository';
import { computeChallengeProgress } from '@/domain/challenges';
import type { DailyCheckin } from '@/domain/checkins';
import { formatMoney } from '@/domain/locale';
import { formatDateYMD, formatDisplayDate } from '@/domain/profile';
import { computeReductionPlan } from '@/domain/reductionPlan';
import { pointsForSmokeFreeChallenge } from '@/domain/rewards';
import {
  computeDashboardStats,
  formatMilestoneCountdown,
  splitDurationMs,
} from '@/domain/stats';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useTimers } from '@/providers/TimersProvider';
import { iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

function getTimeGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { settings } = useSettings();
  const { profile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();
  const { showFeedback } = useFeedback();
  const {
    now,
    activeChallenge,
    streakHistory,
    completeActiveChallenge,
  } = useTimers();
  const [todayCheckin, setTodayCheckin] = useState<DailyCheckin | null>(null);
  const [ledgerPoints, setLedgerPoints] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([getCheckinForDate(db, formatDateYMD(new Date())), getTotalLedgerPoints(db)])
        .then(([checkinRow, pts]) => {
          if (active) {
            setTodayCheckin(checkinRow);
            setLedgerPoints(pts);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [db])
  );

  const stats = useMemo(() => {
    if (!profile) return null;
    return computeDashboardStats(profile, smokeLogs, cravingLogs, now, streakHistory, ledgerPoints);
  }, [profile, smokeLogs, cravingLogs, now, streakHistory, ledgerPoints]);

  const challengeProgress = useMemo(
    () => (activeChallenge ? computeChallengeProgress(activeChallenge, now) : null),
    [activeChallenge, now]
  );

  const reductionPlan = useMemo(
    () => (profile && profile.quitMode === 'reduce' ? computeReductionPlan(profile, now) : null),
    [profile, now]
  );

  if (!profile || !stats) {
    return null;
  }

  async function handleCompleteChallenge() {
    const done = await completeActiveChallenge();
    if (done) {
      const pts = pointsForSmokeFreeChallenge(done.durationMinutes);
      await awardRewardIfNew(db, {
        eventKey: `smoke_free_challenge:${done.id}`,
        eventType: 'smoke_free_challenge',
        title: `Completed ${done.title}`,
        points: pts,
      }).catch(() => {});
      showFeedback({
        title: `Challenge completed · +${pts} pts`,
        message: `${done.title} finished. Ready for your next goal?`,
        tone: 'success',
      });
    }
  }

  const greeting = `${getTimeGreeting(now)}, ${profile.displayName}`;
  const { dashboardMode } = stats;
  const isReduce = dashboardMode === 'reduce';
  const isMaintenance = dashboardMode === 'maintenance';
  const longestParts = splitDurationMs(stats.longestStreakMinutes * 60_000);

  return (
    <Screen>
      {/* 1. Greeting & Context */}
      <View style={styles.greeting}>
        <AppText variant="title">{greeting}</AppText>
        <AppText color="textMuted">
          {isReduce
            ? `Planned quit date: ${formatDisplayDate(profile.quitDate)}`
            : isMaintenance
              ? 'Protecting your smoke-free life, one steady day at a time.'
              : 'Every smoke-free decision builds real momentum.'}
        </AppText>
      </View>

      {/* 2. Adaptive Hero Card (Immediate / Gradual Reduction / Maintenance) */}
      {isReduce ? (
        <HeroCard>
          <View style={styles.heroHeader}>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
                TODAY&apos;S SMOKING TARGET
              </AppText>
              <AppText variant="heading" color="heroText">
                {stats.overAllowanceBy > 0
                  ? `${stats.overAllowanceBy} over today's allowance`
                  : `${stats.remainingAllowance} remaining today`}
              </AppText>
              <AppText variant="caption" color="heroTextMuted">
                {stats.overAllowanceBy > 0
                  ? 'Tomorrow is a fresh start. Every delay still counts.'
                  : 'Cutting down is a practical bridge toward quitting completely.'}
              </AppText>
            </View>

            <CircularProgress
              progress={stats.dailyProgressRatio}
              size={100}
              strokeWidth={9}
              trackColor="rgba(221, 235, 225, 0.2)"
              progressColor={stats.overAllowanceBy > 0 ? colors.coral : colors.heroAccent}
              accessibilityLabel={`Today's cigarette count: ${stats.smokedToday} of ${stats.dailyAllowance}`}
            >
              <AppText variant="metric" color="heroText" tabular>
                {stats.smokedToday}/{stats.dailyAllowance}
              </AppText>
              <AppText variant="caption" color="heroTextMuted">
                logged
              </AppText>
            </CircularProgress>
          </View>

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetricItem}>
              <AppText variant="caption" color="heroTextMuted">
                Allowance
              </AppText>
              <AppText variant="label" color="heroText" tabular>
                {stats.dailyAllowance} / day
              </AppText>
            </View>
            <View style={styles.heroMetricItem}>
              <AppText variant="caption" color="heroTextMuted">
                Smoked
              </AppText>
              <AppText variant="label" color="heroText" tabular>
                {stats.smokedToday}
              </AppText>
            </View>
            <View style={styles.heroMetricItem}>
              <AppText variant="caption" color="heroTextMuted">
                Remaining
              </AppText>
              <AppText variant="label" color="heroAccent" tabular>
                {stats.remainingAllowance}
              </AppText>
            </View>
          </View>
          {reductionPlan && reductionPlan.nextStepTarget !== null && reductionPlan.nextStepDateKey ? (
            <View style={styles.milestoneStrip}>
              <View style={styles.flex}>
                <AppText variant="caption" color="heroTextMuted">
                  Upcoming reduction milestone
                </AppText>
                <AppText variant="label" color="heroAccent">
                  {reductionPlan.nextStepTarget === 0
                    ? `Target quit date · ${formatDisplayDate(`${reductionPlan.nextStepDateKey}T00:00:00`)}`
                    : `Step down to ${reductionPlan.nextStepTarget}/day · ${formatDisplayDate(`${reductionPlan.nextStepDateKey}T00:00:00`)}`}
                </AppText>
              </View>
            </View>
          ) : null}
        </HeroCard>
      ) : (
        <HeroCard>
          <View style={styles.heroHeader}>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
                {isMaintenance ? 'MAINTENANCE · SMOKE-FREE' : 'SMOKE-FREE DURATION'}
              </AppText>

              <View style={styles.counterRow}>
                <View style={styles.counterUnit}>
                  <AppText
                    variant="display"
                    color="heroText"
                    tabular
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {stats.smokeFreeDuration.days}
                  </AppText>
                  <AppText variant="caption" color="heroTextMuted">
                    days
                  </AppText>
                </View>
                <View style={styles.counterUnit}>
                  <AppText
                    variant="display"
                    color="heroText"
                    tabular
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {String(stats.smokeFreeDuration.hours).padStart(2, '0')}
                  </AppText>
                  <AppText variant="caption" color="heroTextMuted">
                    hrs
                  </AppText>
                </View>
                <View style={styles.counterUnit}>
                  <AppText
                    variant="display"
                    color="heroText"
                    tabular
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {String(stats.smokeFreeDuration.minutes).padStart(2, '0')}
                  </AppText>
                  <AppText variant="caption" color="heroTextMuted">
                    min
                  </AppText>
                </View>
              </View>
            </View>

            <CircularProgress
              progress={stats.milestoneProgress}
              size={94}
              strokeWidth={8}
              trackColor="rgba(221, 235, 225, 0.2)"
              progressColor={colors.gold}
              accessibilityLabel={`Progress to next milestone: ${Math.round(stats.milestoneProgress * 100)}%`}
            >
              <AppText variant="label" color="heroText" tabular>
                {Math.round(stats.milestoneProgress * 100)}%
              </AppText>
              <AppText variant="caption" color="heroTextMuted">
                next
              </AppText>
            </CircularProgress>
          </View>

          <View style={styles.milestoneStrip}>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroTextMuted">
                {isMaintenance ? 'Longest streak' : 'Next milestone'}
              </AppText>
              <AppText variant="label" color="heroAccent" tabular>
                {isMaintenance
                  ? `${longestParts.days}d ${longestParts.hours}h`
                  : stats.nextMilestone
                    ? stats.nextMilestone.label
                    : '1 year+ achieved'}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroTextMuted">
                {stats.nextMilestone ? 'Countdown' : 'Status'}
              </AppText>
              <AppText variant="label" color="heroText" tabular>
                {stats.nextMilestone
                  ? formatMilestoneCountdown(stats.countdownToNextMilestoneMinutes)
                  : 'All milestones reached'}
              </AppText>
            </View>
          </View>
        </HeroCard>
      )}

      {/* 3. Single Prominent Primary CTA + Clear Secondary Actions */}
      <View style={styles.ctaGroup}>
        {isReduce ? (
          <>
            <Button
              label="Log a cigarette"
              variant="primary"
              icon="add-circle-outline"
              onPress={() => router.push('/log-smoke')}
            />
            <View style={styles.secondaryRow}>
              <View style={styles.flex}>
                <Button
                  label="Craving SOS"
                  variant="sos"
                  icon="leaf-outline"
                  onPress={() => router.push('/craving-sos')}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  label="Reduction plan"
                  variant="secondary"
                  icon="trending-down-outline"
                  onPress={() => router.push('/(tabs)/progress')}
                />
              </View>
            </View>
          </>
        ) : (
          <>
            <Button
              label="I'm Having a Craving"
              variant="sos"
              icon="leaf-outline"
              onPress={() => router.push('/craving-sos')}
              accessibilityHint="Opens the guided Craving SOS sanctuary"
            />
            <View style={styles.secondaryRow}>
              <View style={styles.flex}>
                <Button
                  label={isMaintenance ? 'Review progress' : 'Next milestone'}
                  variant="secondary"
                  icon="stats-chart-outline"
                  onPress={() => router.push('/(tabs)/progress')}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  label="Record a slip"
                  variant="secondary"
                  icon="create-outline"
                  onPress={() => router.push('/log-smoke')}
                />
              </View>
            </View>
          </>
        )}
      </View>

      {/* 3b. Independent Smoke-Free Challenge Card */}
      {activeChallenge && challengeProgress ? (
        <Card variant={challengeProgress.isComplete ? 'gold' : 'default'}>
          <View style={styles.chartHeader}>
            <AppText
              variant="label"
              color={challengeProgress.isComplete ? 'onGoldSoft' : 'text'}
            >
              {activeChallenge.title}
            </AppText>
            <AppText
              variant="caption"
              color={challengeProgress.isComplete ? 'onGoldSoft' : 'primary'}
              tabular
            >
              {challengeProgress.remainingLabel}
            </AppText>
          </View>
          <View style={[styles.challengeTrack, { backgroundColor: colors.surfaceMuted }]}>
            <View
              style={[
                styles.challengeFill,
                {
                  width: `${Math.round(challengeProgress.ratio * 100)}%`,
                  backgroundColor: challengeProgress.isComplete ? colors.gold : colors.primary,
                },
              ]}
            />
          </View>
          {challengeProgress.isComplete ? (
            <Button
              label="Complete challenge & celebrate"
              icon="trophy-outline"
              onPress={handleCompleteChallenge}
            />
          ) : (
            <Button
              label="Change challenge"
              variant="ghost"
              onPress={() => router.push('/challenge-setup')}
            />
          )}
        </Card>
      ) : (
        <Card variant="outlined">
          <View style={styles.chartHeader}>
            <AppText variant="label">Personal smoke-free challenge</AppText>
            <AppText variant="caption" color="textMuted">
              Optional timer
            </AppText>
          </View>
          <AppText variant="caption" color="textMuted">
            Set a short-term focus goal (30m to 30 days) alongside your main smoke-free clock.
          </AppText>
          <Button
            label="Start my smoke-free challenge"
            variant="secondary"
            icon="timer-outline"
            onPress={() => router.push('/challenge-setup')}
          />
        </Card>
      )}

      {/* 4. Essential Progress Metrics */}
      <View style={styles.statRow}>
        <StatCard
          label="Estimated saved"
          value={formatMoney(stats.moneySavedKobo, settings.currency)}
          icon="wallet-outline"
          accent="gold"
        />
        <StatCard
          label="Cigarettes avoided"
          value={stats.cigarettesAvoided.toLocaleString('en-NG')}
          icon="checkmark-done-outline"
          accent="primary"
        />
      </View>

      {!isReduce ? (
        <View style={styles.statRow}>
          <StatCard
            label="Cravings resisted"
            value={stats.resistedCravings.toLocaleString('en-NG')}
            icon="shield-checkmark-outline"
            accent="lavender"
          />
          <StatCard
            label={`Level ${stats.level.rank} · ${stats.points} pts`}
            value={stats.level.name}
            icon="ribbon-outline"
            accent="gold"
          />
        </View>
      ) : null}

      {/* 5. Weekly Activity */}
      <Card>
        <View style={styles.chartHeader}>
          <AppText variant="heading">
            {isReduce ? 'Weekly reduction' : 'Weekly smoke-free progress'}
          </AppText>
          <AppText variant="caption" color="textMuted">
            Last 7 days
          </AppText>
        </View>
        <WeeklyBarChart data={stats.weeklySeries} mode={stats.mode} />
      </Card>

      {/* 6. Daily Check-In & Next-Step Card */}
      <Card variant="tinted">
        <View style={styles.inlineHeader}>
          <Ionicons
            name={todayCheckin ? 'checkmark-circle-outline' : 'sparkles-outline'}
            size={iconSize.sm}
            color={colors.onPrimarySoft}
            accessible={false}
          />
          <AppText variant="label" color="onPrimarySoft">
            {todayCheckin ? "Today's goal" : 'Daily check-in (+15 pts)'}
          </AppText>
        </View>
        <AppText color="onPrimarySoft">
          {todayCheckin ? todayCheckin.todayGoal : stats.dailyMotivation}
        </AppText>
        <Button
          label={todayCheckin ? "Edit today's check-in" : "Complete today's check-in"}
          variant="secondary"
          icon={todayCheckin ? 'create-outline' : 'checkmark-circle-outline'}
          onPress={() => router.push('/daily-checkin')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  greeting: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  eyebrow: {
    letterSpacing: 1.1,
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(221, 235, 225, 0.2)',
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  heroMetricItem: {
    flex: 1,
    gap: 2,
  },
  counterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.md,
    paddingTop: spacing.xs,
  },
  counterUnit: {
    alignItems: 'flex-start',
  },
  milestoneStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(221, 235, 225, 0.1)',
    borderRadius: radius.control,
    padding: spacing.sm,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  ctaGroup: {
    gap: spacing.sm,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  challengeTrack: {
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  challengeFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
