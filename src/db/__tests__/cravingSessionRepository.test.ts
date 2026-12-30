/**
 * @jest-environment node
 */
import {
  clearActiveCravingSession,
  getActiveCravingSession,
  pauseActiveCravingSession,
  resumeActiveCravingSession,
  startActiveCravingSession,
} from '@/db/cravingSessionRepository';
import { createCravingLog, listCravingLogs } from '@/db/logsRepository';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, runMigrations } from '@/db/migrations';
import { type TestDatabase, createTestDatabase } from '@/test-utils/testDatabase';

const T0 = new Date('2026-12-30T10:00:00.000Z');
const T1 = new Date('2026-12-30T10:02:00.000Z');
const T2 = new Date('2026-12-30T10:05:00.000Z');

describe('cravingSessionRepository', () => {
  let db: TestDatabase;

  beforeEach(async () => {
    db = createTestDatabase();
    await runMigrations(db);
  });

  afterEach(() => db.close());

  it('starts, pauses, resumes, and clears an active craving session', async () => {
    const started = await startActiveCravingSession(
      db,
      {
        intensity: 4,
        trigger: 'Work pressure',
        copingStrategy: 'Guided breathing',
        targetDurationSeconds: 900,
      },
      T0
    );
    expect(started.pausedAt).toBeNull();
    expect(started.accumulatedPausedSeconds).toBe(0);

    const paused = await pauseActiveCravingSession(db, T1);
    expect(paused?.pausedAt).toBe(T1.toISOString());

    const resumed = await resumeActiveCravingSession(db, T2);
    expect(resumed?.pausedAt).toBeNull();
    expect(resumed?.accumulatedPausedSeconds).toBe(180);

    await clearActiveCravingSession(db);
    expect(await getActiveCravingSession(db)).toBeNull();
  });

  it('saves coping_strategy and target_duration_seconds in craving_logs', async () => {
    const created = await createCravingLog(
      db,
      {
        intensity: 5,
        resisted: true,
        trigger: 'Anxiety',
        copingStrategy: 'Taking a short walk',
        durationSeconds: 610,
        targetDurationSeconds: 600,
      },
      T2
    );
    expect(created.copingStrategy).toBe('Taking a short walk');
    expect(created.targetDurationSeconds).toBe(600);
  });

  it('upgrades cleanly from v8 to v9 preserving existing craving_logs', async () => {
    const upgradeDb = createTestDatabase();
    try {
      await runMigrations(upgradeDb, MIGRATIONS.slice(0, 8));
      await upgradeDb.runAsync(
        `INSERT INTO craving_logs (logged_at, date_key, intensity, trigger, resisted, duration_seconds, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [T0.toISOString(), '2026-12-30', 3, 'Stress', 1, 300, null, T0.toISOString(), T0.toISOString()]
      );

      const version = await runMigrations(upgradeDb);
      expect(version).toBe(LATEST_SCHEMA_VERSION);

      const logs = await listCravingLogs(upgradeDb);
      expect(logs).toHaveLength(1);
      expect(logs[0].copingStrategy).toBeNull();
      expect(logs[0].targetDurationSeconds).toBe(0);
    } finally {
      upgradeDb.close();
    }
  });
});
