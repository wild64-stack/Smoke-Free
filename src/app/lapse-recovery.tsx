import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { useDatabase } from '@/db/DatabaseProvider';
import { listUnlockedAchievements } from '@/db/achievementsRepository';
import { awardRewardIfNew } from '@/db/rewardsRepository';
import { formatMoney } from '@/domain/locale';
import { addDaysYMD, defaultDailyTarget, formatDateYMD } from '@/domain/profile';
import { REWARD_POINTS } from '@/domain/rewards';
import { computeDashboardStats, splitDurationMs } from '@/domain/stats';
import { useFeedback } from '@/providers/FeedbackProvider';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useTimers } from '@/providers/TimersProvider';
import { iconSize, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function LapseRecoveryScreen() {
  const router = useRouter();
  const { archivedMinutes } = useLocalSearchParams<{ archivedMinutes?: string }>();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { settings } = useSettings();
  const { profile, saveUserProfile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();
  const { now, streakHistory, milestoneRecords } = useTimers();
  const { showFeedback } = useFeedback();

  const [badgesCount, setBadgesCount] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listUnlockedAchievements(db)
      .then((rows) => {
        if (active) setBadgesCount(rows.length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [db]);

  const stats = useMemo(
    () =>
      profile
        ? computeDashboardStats(profile, smokeLogs, cravingLogs, now, streakHistory)
        : null,
    [profile, smokeLogs, cravingLogs, now, streakHistory]
  );

  const archivedMinNum = Math.max(0, Number.parseInt(archivedMinutes ?? '0', 10) || 0);
  const archivedParts = splitDurationMs(archivedMinNum * 60_000);

  async function handleResumeSmokeFree() {
    setBusy(true);
    try {
      const todayKey = formatDateYMD(new Date());
      const reward = await awardRewardIfNew(db, {
        eventKey: `lapse_recovery:${todayKey}`,
        eventType: 'lapse_recovery',
        title: 'Returned to smoke-free plan',
        points: REWARD_POINTS.lapseRecovery,
      });

      showFeedback({
        title: reward.awarded
          ? `Back on track · +${REWARD_POINTS.lapseRecovery} pts`
          : 'Back on your smoke-free plan',
        message: 'Your fresh streak has begun. All lifetime progress is intact.',
        tone: 'success',
      });
      router.replace('/(tabs)');
    } catch (error) {
      console.error('[SmokeFree] Failed to resume plan', error);
      router.replace('/(tabs)');
    } finally {
      setBusy(false);
    }
  }

  async function handleSwitchToReduce() {
    if (!profile) return;
    setBusy(true);
    try {
      await saveUserProfile({
        displayName: profile.displayName,
        quitMode: 'reduce',
        baselineCigsPerDay: profile.baselineCigsPerDay,
        cigsPerPack: profile.cigsPerPack,
        packPriceNaira: profile.packPriceKobo / 100,
        quitDate: addDaysYMD(new Date(), 30),
        dailyTargetCigs: defaultDailyTarget(profile.baselineCigsPerDay),
      });
      showFeedback({
        title: 'Switched to gradual reduction',
        message: 'A steady 30-day bridge plan is ready on Home.',
        tone: 'info',
      });
      router.replace('/(tabs)');
    } catch (error) {
      console.error('[SmokeFree] Failed to switch to gradual reduction', error);
      Alert.alert('Could not switch plan', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Card variant="coral">
        <View style={styles.headerRow}>
          <Ionicons
            name="heart-outline"
            size={iconSize.md}
            color={colors.onCoralSoft}
            accessible={false}
          />
          <AppText variant="heading" color="onCoralSoft" style={styles.flex}>
            A slip is a moment, not the end
          </AppText>
        </View>
        <AppText color="onCoralSoft">
          Thank you for logging honestly. Most people who quit for good learn from setbacks along
          the way — nothing you built before today has been erased.
        </AppText>
      </Card>

      <HeroCard>
        <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
          WHAT YOU KEPT
        </AppText>

        {archivedMinNum > 0 ? (
          <AppText color="heroText">
            • Your previous{' '}
            {archivedParts.days > 0
              ? `${archivedParts.days}d ${archivedParts.hours}h`
              : `${archivedParts.hours}h ${archivedParts.minutes}m`}{' '}
            streak is archived in your personal history.
          </AppText>
        ) : null}

        {stats ? (
          <>
            <AppText color="heroText" tabular>
              • {stats.cigarettesAvoided.toLocaleString('en-NG')} lifetime cigarettes avoided (
              {formatMoney(stats.moneySavedKobo, settings.currency)} saved)
            </AppText>
            <AppText color="heroText" tabular>
              • {milestoneRecords.length} milestone{milestoneRecords.length === 1 ? '' : 's'} &amp;{' '}
              {badgesCount} lifetime badge{badgesCount === 1 ? '' : 's'} permanently preserved
            </AppText>
          </>
        ) : null}
      </HeroCard>

      <View style={styles.actions}>
        <Button
          label="Resume smoke-free right now"
          icon="sunny-outline"
          onPress={handleResumeSmokeFree}
          loading={busy}
        />
        <Button
          label="Switch to gradual reduction"
          variant="secondary"
          icon="trending-down-outline"
          onPress={handleSwitchToReduce}
          disabled={busy}
        />
        <Button
          label="View professional support & NRT info"
          variant="ghost"
          icon="medical-outline"
          onPress={() => router.push('/cessation-support')}
          disabled={busy}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  eyebrow: { letterSpacing: 1.1 },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
