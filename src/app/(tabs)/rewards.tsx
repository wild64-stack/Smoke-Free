import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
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
import { formatDisplayDate } from '@/domain/profile';
import {
  type UnlockedAchievementRecord,
  buildDailyChallenges,
  computeLevelProgress,
  evaluateBadges,
} from '@/domain/rewards';
import { ACHIEVEMENT_LEVELS, computeDashboardStats } from '@/domain/stats';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function RewardsScreen() {
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { profile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();

  const [persisted, setPersisted] = useState<UnlockedAchievementRecord[]>([]);
  const [reasonsCount, setReasonsCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([listUnlockedAchievements(db), listQuitReasons(db)])
        .then(([achievements, reasons]) => {
          if (active) {
            setPersisted(achievements);
            setReasonsCount(reasons.length);
            setLoaded(true);
          }
        })
        .catch((error) => console.error('[SmokeFree] Failed to load rewards data', error));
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

  const evaluation = useMemo(
    () => (stats ? evaluateBadges(stats, persisted, now) : null),
    [stats, persisted, now]
  );

  // Persist newly earned lifetime badges and give a subtle haptic confirmation.
  useEffect(() => {
    if (!loaded || !evaluation || evaluation.newlyUnlockedIds.length === 0) return;
    const ids = evaluation.newlyUnlockedIds;
    recordUnlockedAchievements(db, ids, now)
      .then(() => {
        setPersisted((prev) => [
          ...ids.map((badgeId) => ({ badgeId, unlockedAt: now.toISOString() })),
          ...prev,
        ]);
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      })
      .catch((error) => console.error('[SmokeFree] Failed to save achievements', error));
  }, [db, loaded, evaluation, now]);

  if (!profile || !stats || !evaluation) return null;

  const levelProgress = computeLevelProgress(stats);
  const challenges = buildDailyChallenges(stats, cravingLogs, reasonsCount, now);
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

      {/* Daily Challenges */}
      <Card>
        <SectionHeader title="Today's challenges" subtitle="Small, steady daily wins." />
        <View style={styles.challengeList}>
          {challenges.map((challenge) => (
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

      {/* Lifetime Achievements */}
      <SectionHeader
        title={`Achievements (${unlockedCount}/${evaluation.badges.length})`}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  betweenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
