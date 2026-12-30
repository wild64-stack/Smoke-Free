import { listUnlockedAchievements } from './achievementsRepository';
import { listDailyCheckins } from './checkinsRepository';
import { listCravingLogs, listSmokeLogs } from './logsRepository';
import { getSchemaVersion } from './migrations';
import { loadProfile } from './profileRepository';
import { listQuitReasons } from './reasonsRepository';
import { listReductionTargetHistory } from './reductionRepository';
import { listChallengeCompletions, listRewardLedger } from './rewardsRepository';
import { listSavingsGoals } from './savingsRepository';
import { loadSettings } from './settingsRepository';
import {
  getActiveChallenge,
  listCompletedChallenges,
  listMilestoneRecords,
  listStreakHistory,
} from './timersRepository';
import type { Database } from './types';

export interface SmokeFreeExportPayload {
  app: 'SmokeFree';
  exportedAt: string;
  schemaVersion: number;
  settings: Awaited<ReturnType<typeof loadSettings>>;
  profile: Awaited<ReturnType<typeof loadProfile>>;
  smokeLogs: Awaited<ReturnType<typeof listSmokeLogs>>;
  cravingLogs: Awaited<ReturnType<typeof listCravingLogs>>;
  savingsGoals: Awaited<ReturnType<typeof listSavingsGoals>>;
  quitReasons: Awaited<ReturnType<typeof listQuitReasons>>;
  unlockedAchievements: Awaited<ReturnType<typeof listUnlockedAchievements>>;
  activeChallenge: Awaited<ReturnType<typeof getActiveChallenge>>;
  completedChallenges: Awaited<ReturnType<typeof listCompletedChallenges>>;
  streakHistory: Awaited<ReturnType<typeof listStreakHistory>>;
  milestoneRecords: Awaited<ReturnType<typeof listMilestoneRecords>>;
  reductionTargetHistory: Awaited<ReturnType<typeof listReductionTargetHistory>>;
  rewardLedger: Awaited<ReturnType<typeof listRewardLedger>>;
  challengeCompletions: Awaited<ReturnType<typeof listChallengeCompletions>>;
  dailyCheckins: Awaited<ReturnType<typeof listDailyCheckins>>;
}

export async function exportAllUserData(
  db: Database,
  now: Date = new Date()
): Promise<SmokeFreeExportPayload> {
  const [
    schemaVersion,
    settings,
    profile,
    smokeLogs,
    cravingLogs,
    savingsGoals,
    quitReasons,
    unlockedAchievements,
    activeChallenge,
    completedChallenges,
    streakHistory,
    milestoneRecords,
    reductionTargetHistory,
    rewardLedger,
    challengeCompletions,
    dailyCheckins,
  ] = await Promise.all([
    getSchemaVersion(db),
    loadSettings(db),
    loadProfile(db),
    listSmokeLogs(db, 10_000),
    listCravingLogs(db, 10_000),
    listSavingsGoals(db),
    listQuitReasons(db),
    listUnlockedAchievements(db),
    getActiveChallenge(db),
    listCompletedChallenges(db),
    listStreakHistory(db),
    listMilestoneRecords(db),
    listReductionTargetHistory(db),
    listRewardLedger(db, 500),
    listChallengeCompletions(db, 500),
    listDailyCheckins(db, 500),
  ]);

  return {
    app: 'SmokeFree',
    exportedAt: now.toISOString(),
    schemaVersion,
    settings,
    profile,
    smokeLogs,
    cravingLogs,
    savingsGoals,
    quitReasons,
    unlockedAchievements,
    activeChallenge,
    completedChallenges,
    streakHistory,
    milestoneRecords,
    reductionTargetHistory,
    rewardLedger,
    challengeCompletions,
    dailyCheckins,
  };
}

/**
 * Deletes all user records atomically while preserving the database schema.
 */
export async function resetAllUserData(db: Database): Promise<void> {
  await db.execAsync('BEGIN IMMEDIATE;');
  try {
    await db.execAsync('DELETE FROM smoke_logs;');
    await db.execAsync('DELETE FROM craving_logs;');
    await db.execAsync('DELETE FROM savings_goals;');
    await db.execAsync('DELETE FROM quit_reasons;');
    await db.execAsync('DELETE FROM daily_checkins;');
    await db.execAsync('DELETE FROM reward_ledger;');
    await db.execAsync('DELETE FROM challenge_completions;');
    await db.execAsync('DELETE FROM active_craving_session;');
    await db.execAsync('DELETE FROM reduction_target_history;');
    await db.execAsync('DELETE FROM smoke_free_challenges;');
    await db.execAsync('DELETE FROM streak_history;');
    await db.execAsync('DELETE FROM milestone_records;');
    await db.execAsync('DELETE FROM unlocked_achievements;');
    await db.execAsync('DELETE FROM user_profile;');
    await db.execAsync('DELETE FROM settings;');
    await db.execAsync('COMMIT;');
  } catch (error) {
    try {
      await db.execAsync('ROLLBACK;');
    } catch {
      // Ignore rollback errors
    }
    throw error;
  }
}
