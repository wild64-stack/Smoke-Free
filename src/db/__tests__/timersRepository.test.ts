/**
 * @jest-environment node
 */
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import {
  ChallengeValidationError,
  archiveStreak,
  cancelChallenge,
  completeChallenge,
  getActiveChallenge,
  listCompletedChallenges,
  listMilestoneRecords,
  listStreakHistory,
  recordMilestones,
  startChallenge,
} from '@/db/timersRepository';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const T0 = new Date('2026-12-30T10:00:00.000Z');
const T1 = new Date('2026-12-30T11:00:00.000Z');

describe('timersRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('starts a single active challenge, cancels prior active on new start, and completes cleanly', async () => {
    const first = await startChallenge(db, 30, undefined, T0);
    expect(first.status).toBe('active');
    expect(first.targetEndAt).toBe('2026-12-30T10:30:00.000Z');

    const second = await startChallenge(db, 60, undefined, T0);
    expect((await getActiveChallenge(db))?.id).toBe(second.id);

    const completed = await completeChallenge(db, second.id, T1);
    expect(completed?.status).toBe('completed');
    expect(await getActiveChallenge(db)).toBeNull();
    expect(await listCompletedChallenges(db)).toHaveLength(1);
  });

  it('cancels an active challenge and rejects invalid durations', async () => {
    await expect(startChallenge(db, 2, undefined, T0)).rejects.toBeInstanceOf(
      ChallengeValidationError
    );
    const active = await startChallenge(db, 60, undefined, T0);
    expect(await cancelChallenge(db, active.id)).toBe(true);
    expect(await getActiveChallenge(db)).toBeNull();
  });

  it('archives streak history and records milestones idempotently', async () => {
    await archiveStreak(db, T0.toISOString(), T1.toISOString(), 60, 'lapse', T1);
    const streaks = await listStreakHistory(db);
    expect(streaks).toHaveLength(1);
    expect(streaks[0].durationMinutes).toBe(60);

    await recordMilestones(db, ['30m', '1h'], T0);
    await recordMilestones(db, ['1h', '3h'], T1);
    const milestones = await listMilestoneRecords(db);
    expect(milestones).toHaveLength(3);
    expect(milestones.find((m) => m.milestoneId === '1h')?.reachedAt).toBe(T0.toISOString());
  });

  it('upgrades cleanly from v6 to v7', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 6));
      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);
      expect(await getActiveChallenge(upgradeDb)).toBeNull();
    } finally {
      upgradeDb.close();
    }
  });
});
