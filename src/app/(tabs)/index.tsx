import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { CircularProgress } from '@/components/CircularProgress';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { StatCard } from '@/components/StatCard';
import { WeeklyBarChart } from '@/components/WeeklyBarChart';
import { formatMoney } from '@/domain/locale';
import { computeDashboardStats } from '@/domain/stats';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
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
  const { settings } = useSettings();
  const { profile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();
  const [now, setNow] = useState(() => new Date());

  // Refresh live smoke-free clock every 30 seconds.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    if (!profile) return null;
    return computeDashboardStats(profile, smokeLogs, cravingLogs, now);
  }, [profile, smokeLogs, cravingLogs, now]);

  if (!profile || !stats) {
    return null;
  }

  const greeting = `${getTimeGreeting(now)}, ${profile.displayName}`;
  const isReduce = stats.mode === 'reduce';

  return (
    <Screen>
      {/* A. Personalised greeting */}
      <View style={styles.greeting}>
        <AppText variant="title">{greeting}</AppText>
        <AppText color="textMuted">Every healthy choice moves you forward.</AppText>
      </View>

      {/* B. Adaptive Hero Progress Card */}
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
                  ? 'Tomorrow is a fresh start. Every cigarette you delay still counts.'
                  : 'Steady reduction is a practical bridge toward quitting completely.'}
              </AppText>
            </View>

            <CircularProgress
              progress={stats.dailyProgressRatio}
              size={104}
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
                Recorded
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
        </HeroCard>
      ) : (
        <HeroCard>
          <View style={styles.heroHeader}>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
                SMOKE-FREE TIME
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
              size={96}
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
                Current milestone
              </AppText>
              <AppText variant="label" color="heroAccent">
                {stats.currentMilestone ? stats.currentMilestone.label : 'Just started'}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="caption" color="heroTextMuted">
                Next achievement
              </AppText>
              <AppText variant="label" color="heroText">
                {stats.nextMilestone ? stats.nextMilestone.label : '1 year+ achieved'}
              </AppText>
            </View>
          </View>
        </HeroCard>
      )}

      {/* C. Prominent Craving SOS & Quick Log */}
      <View style={styles.ctaGroup}>
        <Button
          label="I'm Having a Craving"
          variant="sos"
          icon="leaf-outline"
          onPress={() => router.push('/craving-sos')}
          accessibilityHint="Opens the guided Craving SOS sanctuary"
        />
        <Button
          label={isReduce ? 'Log a cigarette' : 'Record a slip (no judgment)'}
          variant="secondary"
          icon="add-circle-outline"
          onPress={() => router.push('/log-smoke')}
        />
      </View>

      {/* D. 2x2 Progress Statistic Cards */}
      <View style={styles.statRow}>
        <StatCard
          label="Cigarettes avoided"
          value={stats.cigarettesAvoided.toLocaleString('en-NG')}
          icon="checkmark-done-outline"
          accent="primary"
        />
        <StatCard
          label="Estimated saved"
          value={formatMoney(stats.moneySavedKobo, settings.currency)}
          icon="wallet-outline"
          accent="gold"
        />
      </View>

      <View style={styles.statRow}>
        <StatCard
          label="Points earned"
          value={stats.points.toLocaleString('en-NG')}
          icon="sparkles-outline"
          accent="lavender"
        />
        <StatCard
          label={`Level ${stats.level.rank} of 5`}
          value={stats.level.name}
          icon="ribbon-outline"
          accent="gold"
        />
      </View>

      {/* E. Health Recovery Highlight (Mode B) */}
      {!isReduce ? (
        <Card variant="tinted">
          <View style={styles.inlineHeader}>
            <Ionicons
              name="heart-outline"
              size={iconSize.sm}
              color={colors.onPrimarySoft}
              accessible={false}
            />
            <AppText variant="label" color="onPrimarySoft">
              Health recovery highlight
            </AppText>
          </View>
          <AppText color="onPrimarySoft">{stats.healthHighlight}</AppText>
          <AppText variant="caption" color="textMuted">
            General health information based on cessation research, not a personalised medical
            prediction.
          </AppText>
        </Card>
      ) : null}

      {/* F. Weekly Activity Chart */}
      <Card>
        <View style={styles.chartHeader}>
          <AppText variant="heading">
            {isReduce ? 'Weekly reduction' : 'Weekly progress'}
          </AppText>
          <AppText variant="caption" color="textMuted">
            Last 7 days
          </AppText>
        </View>
        <WeeklyBarChart data={stats.weeklySeries} mode={stats.mode} />
      </Card>

      {/* G. Daily Motivation */}
      <Card variant="tinted">
        <AppText variant="caption" color="onPrimarySoft" style={styles.eyebrow}>
          DAILY MOTIVATION
        </AppText>
        <AppText color="onPrimarySoft">{stats.dailyMotivation}</AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
});
