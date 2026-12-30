/**
 * @jest-environment node
 */
import { listUnlockedAchievements, recordUnlockedAchievements } from '@/db/achievementsRepository';
import { computeArchivedStreak, recordLapseTransaction } from '@/db/lapseRepository';
import { listSmokeLogs } from '@/db/logsRepository';
import { runMigrations } from '@/db/migrations';
import { saveProfile } from '@/db/profileRepository';
import { awardRewardIfNew, listRewardLedger } from '@/db/rewardsRepository';
import {
  getActiveChallenge,
  listMilestoneRecords,
  listStreakHistory,
  recordMilestones,
  startChallenge,
} from '@/db/timersRepository';
import { computeDashboardStats } from '@/domain/stats';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const QUIT_TIME = new Date('2026-12-25T10:00:00.000Z');
const LAPSE_TIME = new Date('2026-12-30T10:00:00.000Z'); // Exactly 5 days (7200 min) later

describe('lapseRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('archives prior streak, cancels active challenge, and preserves all lifetime achievements', async () => {
    const profile = await saveProfile(
      db,
      {
        displayName: 'Tunde',
        quitMode: 'quit_now',
        baselineCigsPerDay: 10,
        cigsPerPack: 20,
        packPriceNaira: 2000,
        quitDate: QUIT_TIME.toISOString(),
      },
      QUIT_TIME
    );

    await recordMilestones(db, ['30m', '24h', '3d'], QUIT_TIME);
    await recordUnlockedAchievements(db, ['first_step', 'day_one'], QUIT_TIME);
    await awardRewardIfNew(
      db,
      { eventKey: 'milestone:3d', eventType: 'milestone', title: '3 days reached', points: 40 },
      QUIT_TIME
    );
    await startChallenge(db, 1440, undefined, QUIT_TIME);

    const result = await recordLapseTransaction(
      db,
      { count: 1, isLapse: true, trigger: 'Stress', note: 'Long day' },
      QUIT_TIME.toISOString(),
      LAPSE_TIME
    );

    expect(result.smokeLog.isLapse).toBe(true);
    expect(result.archivedStreakMinutes).toBe(5 * 24 * 60);

    // Active challenge cancelled cleanly
    expect(await getActiveChallenge(db)).toBeNull();

    // Streak archived
    const history = await listStreakHistory(db);
    expect(history).toHaveLength(1);
    expect(history[0].durationMinutes).toBe(7200);

    // Lifetime milestones, badges, and reward ledger 100% preserved
    expect(await listMilestoneRecords(db)).toHaveLength(3);
    expect(await listUnlockedAchievements(db)).toHaveLength(2);
    expect(await listRewardLedger(db)).toHaveLength(1);

    // Dashboard stats preserve longest streak & lifetime avoided while resetting current streak
    const smokes = await listSmokeLogs(db);
    const stats = computeDashboardStats(profile, smokes, [], LAPSE_TIME, history, 40);
    expect(stats.smokeFreeDuration.totalMinutes).toBe(0);
    expect(stats.longestStreakMinutes).toBe(7200);
    expect(stats.cigarettesAvoided).toBe(49); // 50 expected - 1 smoked
  });

  it('skips archiving streaks shorter than 1 minute', () => {
    expect(
      computeArchivedStreak('2026-12-30T10:00:00.000Z', '2026-12-30T10:00:30.000Z')
    ).toEqual({ durationMinutes: 0, shouldArchive: false });
  });
});
