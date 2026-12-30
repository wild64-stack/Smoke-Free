import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { useDatabase } from '@/db/DatabaseProvider';
import {
  listUnlockedAchievements,
  recordUnlockedAchievements,
} from '@/db/achievementsRepository';
import { listQuitReasons } from '@/db/reasonsRepository';
import {
  awardRewardIfNew,
  getTotalLedgerPoints,
  listRewardLedger,
  recordChallengeCompletion,
} from '@/db/rewardsRepository';
import { formatLogTimestamp } from '@/domain/logs';
import { formatDateYMD, formatDisplayDate } from '@/domain/profile';
import {
  REWARD_POINTS,
  type RewardLedgerEntry,
  type UnlockedAchievementRecord,
  buildDailyChallenges,
  buildWeeklyChallenges,
  computeLevelProgress,
  evaluateBadges,
  getISOWeekKey,
} from '@/domain/rewards';
import { ACHIEVEMENT_LEVELS, computeDashboardStats } from '@/domain/stats';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useTimers } from '@/providers/TimersProvider';
import { iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function ActivitiesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { profile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();
  const { now, streakHistory, completedChallenges } = useTimers();

  const [persisted, setPersisted] = useState<UnlockedAchievementRecord[]>([]);
  const [reasonsCount, setReasonsCount] = useState(0);
  const [ledgerPoints, setLedgerPoints] = useState(0);
  const [ledger, setLedger] = useState<RewardLedgerEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadData = useCallback(async () => {
    const [achievements, reasons, totalPts, history] = await Promise.all([
      listUnlockedAchievements(db),
      listQuitReasons(db),
      getTotalLedgerPoints(db),
      listRewardLedger(db, 15),
    ]);
    setPersisted(achievements);
    setReasonsCount(reasons.length);
    setLedgerPoints(totalPts);
    setLedger(history);
    setLoaded(true);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        listUnlockedAchievements(db),
        listQuitReasons(db),
        getTotalLedgerPoints(db),
        listRewardLedger(db, 15),
      ])
        .then(([achievements, reasons, totalPts, history]) => {
          if (active) {
            setPersisted(achievements);
            setReasonsCount(reasons.length);
            setLedgerPoints(totalPts);
            setLedger(history);
            setLoaded(true);
          }
        })
        .catch((error) => console.error('[SmokeFree] Failed to load activities data', error));
      return () => {
        active = false;
      };
    }, [db])
  );

  const stats = useMemo(
    () =>
      profile
        ? computeDashboardStats(profile, smokeLogs, cravingLogs, now, streakHistory, ledgerPoints)
        : null,
    [profile, smokeLogs, cravingLogs, now, streakHistory, ledgerPoints]
  );

  const evaluation = useMemo(
    () => (stats ? evaluateBadges(stats, persisted, now) : null),
    [stats, persisted, now]
  );

  const dailyChallenges = useMemo(
    () => (stats ? buildDailyChallenges(stats, cravingLogs, reasonsCount, now) : []),
    [stats, cravingLogs, reasonsCount, now]
  );

  const weeklyChallenges = useMemo(
    () =>
      stats ? buildWeeklyChallenges(stats, cravingLogs, completedChallenges.length, now) : [],
    [stats, cravingLogs, completedChallenges.length, now]
  );

  // Persist newly earned lifetime badges and deduplicated challenge rewards.
  useEffect(() => {
    if (!loaded || !evaluation || !stats) return;
    let active = true;

    async function syncRewards() {
      let changed = false;

      if (evaluation && evaluation.newlyUnlockedIds.length > 0) {
        await recordUnlockedAchievements(db, evaluation.newlyUnlockedIds, now);
        changed = true;
      }

      const todayKey = formatDateYMD(now);
      for (const ch of dailyChallenges) {
        if (!ch.completed) continue;
        const done = await recordChallengeCompletion(db, todayKey, ch.id, now);
        if (done.newlyCompleted) {
          await awardRewardIfNew(
            db,
            {
              eventKey: `daily_challenge:${todayKey}:${ch.id}`,
              eventType: 'daily_challenge',
              title: ch.title,
              points: REWARD_POINTS.dailyChallenge,
            },
            now
          );
          changed = true;
        }
      }

      const weekKey = getISOWeekKey(now);
      for (const wch of weeklyChallenges) {
        if (!wch.completed) continue;
        const done = await recordChallengeCompletion(db, weekKey, wch.id, now);
        if (done.newlyCompleted) {
          await awardRewardIfNew(
            db,
            {
              eventKey: `weekly_challenge:${weekKey}:${wch.id}`,
              eventType: 'weekly_challenge',
              title: wch.title,
              points: REWARD_POINTS.weeklyChallenge,
            },
            now
          );
          changed = true;
        }
      }

      if (changed && active) {
        await loadData();
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    }

    syncRewards().catch((error) => console.error('[SmokeFree] Failed to sync rewards', error));
    return () => {
      active = false;
    };
  }, [db, loaded, evaluation, stats, dailyChallenges, weeklyChallenges, now, loadData]);

  if (!profile || !stats || !evaluation) return null;

  const levelProgress = computeLevelProgress(stats);
  const unlockedCount = evaluation.badges.filter((b) => b.unlocked).length;

  return (
    <Screen>
      {/* Level & Points Hero */}
      <HeroCard>
        <View style={styles.betweenRow}>
          <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
            LEVEL {stats.level.rank} OF {ACHIEVEMENT_LEVELS.length}
          </AppText>
          <View style={styles.pointsPill}>
            <Ionicons name="sparkles" size={14} color={colors.gold} accessible={false} />
            <AppText variant="caption" color="heroText" tabular>
              {stats.points.toLocaleString('en-NG')} pts
            </AppText>
          </View>
        </View>

        <AppText variant="title" color="heroText">
          {stats.level.name}
        </AppText>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(levelProgress.ratio * 100)}%`,
                backgroundColor: colors.gold,
              },
            ]}
          />
        </View>

        <AppText variant="caption" color="heroTextMuted">
          {levelProgress.pointsToNext !== null
            ? `${levelProgress.pointsToNext.toLocaleString('en-NG')} points to reach ${
                ACHIEVEMENT_LEVELS[stats.level.rank]?.name ?? 'the next level'
              }`
            : 'Highest level achieved — keep inspiring yourself every day.'}
        </AppText>
      </HeroCard>

      {/* Primary Action CTA */}
      <Button
        label="Start a smoke-free challenge"
        icon="timer-outline"
        onPress={() => router.push('/challenge-setup')}
      />

      {/* Daily Challenges */}
      <Card>
        <SectionHeader title="Today's challenges" subtitle="+20 pts each, once per day." />
        <View style={styles.challengeList}>
          {dailyChallenges.map((challenge) => (
            <View
              key={challenge.id}
              style={[styles.challengeRow, { borderTopColor: colors.border }]}
            >
              <View
                style={[
                  styles.checkBadge,
                  {
                    backgroundColor: challenge.completed
                      ? colors.primarySoft
                      : colors.surfaceMuted,
                  },
                ]}
              >
                <Ionicons
                  name={challenge.completed ? 'checkmark' : 'ellipse-outline'}
                  size={iconSize.sm}
                  color={challenge.completed ? colors.onPrimarySoft : colors.textSubtle}
                  accessible={false}
                />
              </View>
              <View style={styles.flex}>
                <AppText variant="label">{challenge.title}</AppText>
                <AppText variant="caption" color="textMuted">
                  {challenge.subtitle}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      </Card>

      {/* Weekly Challenges */}
      <Card>
        <SectionHeader title="This week's challenges" subtitle="+60 pts each, once per week." />
        <View style={styles.challengeList}>
          {weeklyChallenges.map((challenge) => {
            const pct = Math.min(100, Math.round((challenge.current / Math.max(1, challenge.target)) * 100));
            return (
              <View
                key={challenge.id}
                style={[styles.weeklyRow, { borderTopColor: colors.border }]}
              >
                <View style={styles.betweenRow}>
                  <AppText variant="label" style={styles.flex}>
                    {challenge.title}
                  </AppText>
                  <AppText
                    variant="caption"
                    tabular
                    color={challenge.completed ? 'primary' : 'textMuted'}
                  >
                    {challenge.completed ? 'Completed' : `${challenge.current}/${challenge.target}`}
                  </AppText>
                </View>
                <AppText variant="caption" color="textMuted">
                  {challenge.subtitle}
                </AppText>
                <View style={[styles.weeklyTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: challenge.completed ? colors.gold : colors.primary,
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      {/* Lifetime Achievements */}
      <SectionHeader
        title={`Lifetime badges (${unlockedCount}/${evaluation.badges.length})`}
        subtitle="Unlocked badges stay with you permanently — even after a slip."
      />

      <View style={styles.badgeGrid}>
        {evaluation.badges.map((badge) => (
          <Card
            key={badge.id}
            variant={badge.unlocked ? 'gold' : 'default'}
            style={[styles.badgeCard, !badge.unlocked && styles.lockedCard]}
          >
            <View
              style={[
                styles.badgeIconWrap,
                {
                  backgroundColor: badge.unlocked ? colors.gold : colors.surfaceMuted,
                },
              ]}
            >
              <Ionicons
                name={badge.unlocked ? badge.icon : 'lock-closed-outline'}
                size={iconSize.md}
                color={badge.unlocked ? colors.heroSurface : colors.textSubtle}
                accessible={false}
              />
            </View>

            <AppText
              variant="label"
              color={badge.unlocked ? 'onGoldSoft' : 'text'}
              numberOfLines={2}
            >
              {badge.title}
            </AppText>
            <AppText
              variant="caption"
              color={badge.unlocked ? 'onGoldSoft' : 'textMuted'}
              numberOfLines={3}
            >
              {badge.description}
            </AppText>

            {badge.unlocked && badge.unlockedAt ? (
              <AppText variant="caption" color="onGoldSoft" style={styles.dateNote}>
                Earned {formatDisplayDate(badge.unlockedAt)}
              </AppText>
            ) : null}
          </Card>
        ))}
      </View>

      {/* Personal Reward History */}
      {ledger.length > 0 ? (
        <Card>
          <SectionHeader title="Recent reward history" subtitle="Deduplicated points log." />
          <View style={styles.challengeList}>
            {ledger.slice(0, 8).map((entry) => (
              <View
                key={entry.id}
                style={[styles.challengeRow, { borderTopColor: colors.border }]}
              >
                <View style={styles.flex}>
                  <AppText variant="label">{entry.title}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {formatLogTimestamp(entry.awardedAt)}
                  </AppText>
                </View>
                <AppText variant="label" color="primary" tabular>
                  +{entry.points} pts
                </AppText>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  betweenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  eyebrow: { letterSpacing: 1.1 },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(221, 235, 225, 0.14)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(221, 235, 225, 0.2)',
    overflow: 'hidden',
  },
  weeklyTrack: {
    height: 6,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  challengeList: {
    paddingTop: spacing.xs,
  },
  challengeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  weeklyRow: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  checkBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  badgeCard: {
    width: '48.5%',
    gap: spacing.xs,
  },
  lockedCard: {
    opacity: 0.72,
  },
  badgeIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  dateNote: {
    marginTop: spacing.xs,
    opacity: 0.85,
  },
});
