import type { ActiveCravingSession } from '@/domain/cravingSos';

import type { Database } from './types';

interface ActiveSessionRow {
  id: number;
  intensity: number;
  trigger: string | null;
  coping_strategy: string;
  target_duration_seconds: number;
  started_at: string;
  paused_at: string | null;
  accumulated_paused_seconds: number;
}

function mapRow(row: ActiveSessionRow): ActiveCravingSession {
  return {
    intensity: row.intensity,
    trigger: row.trigger,
    copingStrategy: row.coping_strategy,
    targetDurationSeconds: row.target_duration_seconds,
    startedAt: row.started_at,
    pausedAt: row.paused_at,
    accumulatedPausedSeconds: row.accumulated_paused_seconds,
  };
}

export async function getActiveCravingSession(
  db: Database
): Promise<ActiveCravingSession | null> {
  const row = await db.getFirstAsync<ActiveSessionRow>(
    'SELECT * FROM active_craving_session WHERE id = 1',
    []
  );
  return row ? mapRow(row) : null;
}

export async function startActiveCravingSession(
  db: Database,
  input: {
    intensity: number;
    trigger: string | null;
    copingStrategy: string;
    targetDurationSeconds: number;
  },
  now: Date = new Date()
): Promise<ActiveCravingSession> {
  const startedAt = now.toISOString();
  await db.runAsync(
    `INSERT INTO active_craving_session (
       id, intensity, trigger, coping_strategy, target_duration_seconds,
       started_at, paused_at, accumulated_paused_seconds
     ) VALUES (1, ?, ?, ?, ?, ?, NULL, 0)
     ON CONFLICT(id) DO UPDATE SET
       intensity = excluded.intensity,
       trigger = excluded.trigger,
       coping_strategy = excluded.coping_strategy,
       target_duration_seconds = excluded.target_duration_seconds,
       started_at = excluded.started_at,
       paused_at = NULL,
       accumulated_paused_seconds = 0`,
    [
      input.intensity,
      input.trigger,
      input.copingStrategy,
      input.targetDurationSeconds,
      startedAt,
    ]
  );

  const saved = await getActiveCravingSession(db);
  if (!saved) throw new Error('Active craving session was saved but could not be reloaded');
  return saved;
}

export async function pauseActiveCravingSession(
  db: Database,
  now: Date = new Date()
): Promise<ActiveCravingSession | null> {
  const existing = await getActiveCravingSession(db);
  if (!existing || existing.pausedAt) return existing;

  await db.runAsync(
    'UPDATE active_craving_session SET paused_at = ? WHERE id = 1',
    [now.toISOString()]
  );
  return getActiveCravingSession(db);
}

export async function resumeActiveCravingSession(
  db: Database,
  now: Date = new Date()
): Promise<ActiveCravingSession | null> {
  const existing = await getActiveCravingSession(db);
  if (!existing || !existing.pausedAt) return existing;

  const pausedMs = Date.parse(existing.pausedAt);
  const additionalPaused = Number.isNaN(pausedMs)
    ? 0
    : Math.max(0, Math.floor((now.getTime() - pausedMs) / 1000));

  await db.runAsync(
    `UPDATE active_craving_session
     SET paused_at = NULL, accumulated_paused_seconds = ?
     WHERE id = 1`,
    [existing.accumulatedPausedSeconds + additionalPaused]
  );
  return getActiveCravingSession(db);
}

export async function clearActiveCravingSession(db: Database): Promise<void> {
  await db.runAsync('DELETE FROM active_craving_session WHERE id = 1', []);
}
