/**
 * @jest-environment node
 */
import { recordUnlockedAchievements } from '@/db/achievementsRepository';
import { upsertDailyCheckin } from '@/db/checkinsRepository';
import {
  clearActiveCravingSession,
  pauseActiveCravingSession,
  resumeActiveCravingSession,
  startActiveCravingSession,
} from '@/db/cravingSessionRepository';
import { exportAllUserData, resetAllUserData } from '@/db/dataManagementRepository';
import { recordLapseTransaction } from '@/db/lapseRepository';
import { createCravingLog, listCravingLogs, listSmokeLogs } from '@/db/logsRepository';
import { LATEST_SCHEMA_VERSION, getSchemaVersion, runMigrations } from '@/db/migrations';
import { saveProfile } from '@/db/profileRepository';
import { createQuitReason } from '@/db/reasonsRepository';
import { recordReductionTarget } from '@/db/reductionRepository';
import { awardRewardIfNew, getTotalLedgerPoints } from '@/db/rewardsRepository';
import { createSavingsGoal } from '@/db/savingsRepository';
import {
  completeChallenge,
  listMilestoneRecords,
  listStreakHistory,
  recordMilestones,
  startChallenge,
} from '@/db/timersRepository';
import { computeSessionRemainingSeconds } from '@/domain/cravingSos';
import { buildUnifiedJournal, computeCravingInsights } from '@/domain/insights';
import { computeDashboardStats } from '@/domain/stats';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

describe('End-to-End SmokeFree User Journeys (SQLite Integration)', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('completes onboarding, challenge, persisted SOS, check-in, insights, lapse recovery, export, and reset', async () => {
    const t0 = new Date('2026-12-26T09:00:00.000Z');
    const tNow = new Date('2026-12-30T09:00:00.000Z'); // 4 days later

    // Journey A: Onboarding
    const profile = await saveProfile(
      db,
      {
        displayName: 'Ada',
        quitMode: 'quit_now',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 2000,
        quitDate: t0.toISOString(),
      },
      t0
    );
    await createQuitReason(db, 'Healthier lungs', t0);
    await createSavingsGoal(db, { title: 'Weekend trip', targetNaira: 50000 }, t0);
    await recordReductionTarget(db, '2026-12-26', 0, t0);
    await recordMilestones(db, ['30m', '24h', '3d'], tNow);
    await recordUnlockedAchievements(db, ['first_step', 'day_one'], tNow);

    // Journey B & F: Smoke-Free Challenge + Deduplicated Reward
    const ch = await startChallenge(db, 60, undefined, t0);
    const completed = await completeChallenge(db, ch.id, new Date(t0.getTime() + 61 * 60_000));
    expect(completed?.status).toBe('completed');
    const r1 = await awardRewardIfNew(
      db,
      { eventKey: `smoke_free_challenge:${ch.id}`, eventType: 'challenge', title: ch.title, points: 25 },
      t0
    );
    const r1Dup = await awardRewardIfNew(
      db,
      { eventKey: `smoke_free_challenge:${ch.id}`, eventType: 'challenge', title: ch.title, points: 25 },
      t0
    );
    expect(r1.awarded).toBe(true);
    expect(r1Dup.awarded).toBe(false);

    // Journey D & E: Persisted Craving SOS with Pause/Resume & Explicit Confirmation
    await startActiveCravingSession(
      db,
      {
        intensity: 4,
        trigger: 'Stress',
        copingStrategy: 'Guided breathing',
        targetDurationSeconds: 600,
      },
      tNow
    );
    await pauseActiveCravingSession(db, new Date(tNow.getTime() + 120_000));
    const resumed = await resumeActiveCravingSession(db, new Date(tNow.getTime() + 180_000));
    expect(resumed).not.toBeNull();
    expect(computeSessionRemainingSeconds(resumed!, new Date(tNow.getTime() + 240_000))).toBe(420);
    await clearActiveCravingSession(db);

    for (let i = 0; i < 3; i += 1) {
      await createCravingLog(
        db,
        {
          intensity: 4,
          resisted: true,
          trigger: 'Stress',
          copingStrategy: 'Guided breathing',
          durationSeconds: 300,
          targetDurationSeconds: 300,
        },
        new Date(tNow.getTime() + i * 60_000)
      );
    }

    // Journey H: Check-In + Insights + Unified Journal
    const checkin = await upsertDailyCheckin(
      db,
      {
        feeling: 'Strong',
        cravingManagement: 'Used breathing / SOS',
        todayGoal: 'Stay completely smoke-free',
      },
      '2026-12-30',
      tNow
    );
    const cravings = await listCravingLogs(db);
    const insights = computeCravingInsights(cravings);
    expect(insights.length).toBeGreaterThanOrEqual(3);
    expect(buildUnifiedJournal([checkin], cravings, [], 'all')).toHaveLength(4);

    // Journey G: Lapse preserves milestones, badges, reward ledger, and archives 4-day streak
    const lapse = await recordLapseTransaction(
      db,
      { count: 1, isLapse: true, trigger: 'Stress' },
      t0.toISOString(),
      tNow
    );
    expect(lapse.archivedStreakMinutes).toBe(4 * 24 * 60);
    expect(await listMilestoneRecords(db)).toHaveLength(3);
    expect(await getTotalLedgerPoints(db)).toBe(25);

    const statsAfterLapse = computeDashboardStats(
      profile,
      await listSmokeLogs(db),
      cravings,
      tNow,
      await listStreakHistory(db),
      await getTotalLedgerPoints(db)
    );
    expect(statsAfterLapse.longestStreakMinutes).toBe(4 * 24 * 60);
    expect(statsAfterLapse.cigarettesAvoided).toBe(39);

    // Full Export & Full Atomic Reset
    const exported = await exportAllUserData(db, tNow);
    expect(exported.schemaVersion).toBe(LATEST_SCHEMA_VERSION);
    expect(exported.dailyCheckins).toHaveLength(1);
    expect(exported.streakHistory).toHaveLength(1);
    expect(exported.rewardLedger).toHaveLength(1);

    await resetAllUserData(db);
    const emptyExport = await exportAllUserData(db, tNow);
    expect(emptyExport.profile).toBeNull();
    expect(emptyExport.smokeLogs).toHaveLength(0);
    expect(emptyExport.cravingLogs).toHaveLength(0);
    expect(emptyExport.dailyCheckins).toHaveLength(0);
    expect(emptyExport.streakHistory).toHaveLength(0);
    expect(emptyExport.rewardLedger).toHaveLength(0);
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
  });
});
