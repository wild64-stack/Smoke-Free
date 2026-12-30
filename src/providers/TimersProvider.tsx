import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { useDatabase } from '@/db/DatabaseProvider';
import {
  cancelChallenge,
  completeChallenge,
  getActiveChallenge,
  listCompletedChallenges,
  listMilestoneRecords,
  listStreakHistory,
  recordMilestones,
  startChallenge,
} from '@/db/timersRepository';
import type { SmokeFreeChallenge, StreakHistoryRecord } from '@/domain/challenges';
import { type MilestoneRecord, evaluateMilestones } from '@/domain/milestones';
import { computeDashboardStats } from '@/domain/stats';

import { useLogs } from './LogsProvider';
import { useProfile } from './ProfileProvider';

interface TimersContextValue {
  now: Date;
  activeChallenge: SmokeFreeChallenge | null;
  completedChallenges: SmokeFreeChallenge[];
  streakHistory: StreakHistoryRecord[];
  milestoneRecords: MilestoneRecord[];
  startNewChallenge: (durationMinutes: number, customTitle?: string) => Promise<SmokeFreeChallenge>;
  completeActiveChallenge: () => Promise<SmokeFreeChallenge | null>;
  cancelActiveChallenge: () => Promise<boolean>;
  refreshTimers: () => Promise<void>;
  clearTimersState: () => void;
}

const TimersContext = createContext<TimersContextValue | null>(null);

export function TimersProvider({ children }: { children: ReactNode }) {
  const { db } = useDatabase();
  const { profile } = useProfile();
  const { smokeLogs, cravingLogs } = useLogs();

  const [now, setNow] = useState(() => new Date());
  const [activeChallenge, setActiveChallenge] = useState<SmokeFreeChallenge | null>(null);
  const [completedChallenges, setCompletedChallenges] = useState<SmokeFreeChallenge[]>([]);
  const [streakHistory, setStreakHistory] = useState<StreakHistoryRecord[]>([]);
  const [milestoneRecords, setMilestoneRecords] = useState<MilestoneRecord[]>([]);

  const loadAll = useCallback(async () => {
    const [active, completed, streaks, milestones] = await Promise.all([
      getActiveChallenge(db),
      listCompletedChallenges(db),
      listStreakHistory(db),
      listMilestoneRecords(db),
    ]);
    setActiveChallenge(active);
    setCompletedChallenges(completed);
    setStreakHistory(streaks);
    setMilestoneRecords(milestones);
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getActiveChallenge(db),
      listCompletedChallenges(db),
      listStreakHistory(db),
      listMilestoneRecords(db),
    ])
      .then(([active, completed, streaks, milestones]) => {
        if (!cancelled) {
          setActiveChallenge(active);
          setCompletedChallenges(completed);
          setStreakHistory(streaks);
          setMilestoneRecords(milestones);
        }
      })
      .catch((error) => console.error('[SmokeFree] Failed to load timers state', error));
    return () => {
      cancelled = true;
    };
  }, [db]);

  // Refresh clock every 15s (or 1s when an active challenge is under 1 hour) and immediately on AppState resume.
  useEffect(() => {
    const tickMs = activeChallenge ? 1000 : 15_000;
    const interval = setInterval(() => setNow(new Date()), tickMs);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setNow(new Date());
      }
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [activeChallenge]);

  // Persist newly reached smoke-free milestones idempotently.
  useEffect(() => {
    if (!profile || profile.quitMode === 'reduce') return;
    const stats = computeDashboardStats(profile, smokeLogs, cravingLogs, now, streakHistory);
    const evalResult = evaluateMilestones(stats.smokeFreeDuration.totalMinutes, milestoneRecords);
    if (evalResult.newlyReachedIds.length === 0) return;

    const reachedIds = evalResult.newlyReachedIds;
    recordMilestones(db, reachedIds, now)
      .then(() => {
        setMilestoneRecords((prev) => [
          ...reachedIds.map((milestoneId) => ({ milestoneId, reachedAt: now.toISOString() })),
          ...prev,
        ]);
      })
      .catch((error) => console.error('[SmokeFree] Failed to record milestones', error));
  }, [db, profile, smokeLogs, cravingLogs, now, streakHistory, milestoneRecords]);

  const startNewChallenge = useCallback(
    async (durationMinutes: number, customTitle?: string) => {
      const created = await startChallenge(db, durationMinutes, customTitle, new Date());
      setActiveChallenge(created);
      setNow(new Date());
      return created;
    },
    [db]
  );

  const completeActiveChallenge = useCallback(async () => {
    if (!activeChallenge) return null;
    const completed = await completeChallenge(db, activeChallenge.id, new Date());
    if (completed) {
      setActiveChallenge(null);
      setCompletedChallenges((prev) => [completed, ...prev]);
    }
    return completed;
  }, [db, activeChallenge]);

  const cancelActiveChallenge = useCallback(async () => {
    if (!activeChallenge) return false;
    const ok = await cancelChallenge(db, activeChallenge.id);
    if (ok) setActiveChallenge(null);
    return ok;
  }, [db, activeChallenge]);

  const clearTimersState = useCallback(() => {
    setActiveChallenge(null);
    setCompletedChallenges([]);
    setStreakHistory([]);
    setMilestoneRecords([]);
  }, []);

  const value = useMemo<TimersContextValue>(
    () => ({
      now,
      activeChallenge,
      completedChallenges,
      streakHistory,
      milestoneRecords,
      startNewChallenge,
      completeActiveChallenge,
      cancelActiveChallenge,
      refreshTimers: loadAll,
      clearTimersState,
    }),
    [
      now,
      activeChallenge,
      completedChallenges,
      streakHistory,
      milestoneRecords,
      startNewChallenge,
      completeActiveChallenge,
      cancelActiveChallenge,
      loadAll,
      clearTimersState,
    ]
  );

  return <TimersContext.Provider value={value}>{children}</TimersContext.Provider>;
}

export function useTimers(): TimersContextValue {
  const value = useContext(TimersContext);
  if (!value) throw new Error('useTimers must be used inside <TimersProvider>');
  return value;
}
