import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useDatabase } from '@/db/DatabaseProvider';
import {
  createCravingLog,
  createSmokeLog,
  deleteCravingLog,
  deleteSmokeLog,
  listCravingLogs,
  listSmokeLogs,
  updateCravingLog,
  updateSmokeLog,
} from '@/db/logsRepository';
import {
  type CravingLog,
  type CravingLogInput,
  type SmokeLog,
  type SmokeLogInput,
  countResistedCravings,
  sumCigarettesForDate,
} from '@/domain/logs';
import { formatDateYMD } from '@/domain/profile';

interface LogsContextValue {
  smokeLogs: SmokeLog[];
  cravingLogs: CravingLog[];
  todayCigarettes: number;
  resistedCravingsCount: number;
  loading: boolean;
  refreshLogs: () => Promise<void>;
  addSmokeLog: (input: SmokeLogInput) => Promise<SmokeLog>;
  editSmokeLog: (id: number, input: SmokeLogInput) => Promise<SmokeLog | null>;
  removeSmokeLog: (id: number) => Promise<boolean>;
  addCravingLog: (input: CravingLogInput) => Promise<CravingLog>;
  editCravingLog: (id: number, input: CravingLogInput) => Promise<CravingLog | null>;
  removeCravingLog: (id: number) => Promise<boolean>;
  clearLogsState: () => void;
}

const LogsContext = createContext<LogsContextValue | null>(null);

export function LogsProvider({ children }: { children: ReactNode }) {
  const { db } = useDatabase();
  const [smokeLogs, setSmokeLogs] = useState<SmokeLog[]>([]);
  const [cravingLogs, setCravingLogs] = useState<CravingLog[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshLogs = useCallback(async () => {
    try {
      const [smokes, cravings] = await Promise.all([
        listSmokeLogs(db, 300),
        listCravingLogs(db, 300),
      ]);
      setSmokeLogs(smokes);
      setCravingLogs(cravings);
    } catch (error) {
      console.error('[SmokeFree] Failed to load logs', error);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listSmokeLogs(db, 300), listCravingLogs(db, 300)])
      .then(([smokes, cravings]) => {
        if (!cancelled) {
          setSmokeLogs(smokes);
          setCravingLogs(cravings);
          setLoading(false);
        }
      })
      .catch((error) => {
        console.error('[SmokeFree] Failed to load logs', error);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const addSmokeLog = useCallback(
    async (input: SmokeLogInput) => {
      const created = await createSmokeLog(db, input);
      setSmokeLogs((prev) => [created, ...prev]);
      return created;
    },
    [db]
  );

  const editSmokeLog = useCallback(
    async (id: number, input: SmokeLogInput) => {
      const updated = await updateSmokeLog(db, id, input);
      if (updated) {
        setSmokeLogs((prev) => prev.map((item) => (item.id === id ? updated : item)));
      }
      return updated;
    },
    [db]
  );

  const removeSmokeLog = useCallback(
    async (id: number) => {
      const removed = await deleteSmokeLog(db, id);
      if (removed) {
        setSmokeLogs((prev) => prev.filter((item) => item.id !== id));
      }
      return removed;
    },
    [db]
  );

  const addCravingLog = useCallback(
    async (input: CravingLogInput) => {
      const created = await createCravingLog(db, input);
      setCravingLogs((prev) => [created, ...prev]);
      return created;
    },
    [db]
  );

  const editCravingLog = useCallback(
    async (id: number, input: CravingLogInput) => {
      const updated = await updateCravingLog(db, id, input);
      if (updated) {
        setCravingLogs((prev) => prev.map((item) => (item.id === id ? updated : item)));
      }
      return updated;
    },
    [db]
  );

  const removeCravingLog = useCallback(
    async (id: number) => {
      const removed = await deleteCravingLog(db, id);
      if (removed) {
        setCravingLogs((prev) => prev.filter((item) => item.id !== id));
      }
      return removed;
    },
    [db]
  );

  const todayKey = formatDateYMD(new Date());
  const todayCigarettes = useMemo(
    () => sumCigarettesForDate(smokeLogs, todayKey),
    [smokeLogs, todayKey]
  );
  const resistedCravingsCount = useMemo(
    () => countResistedCravings(cravingLogs),
    [cravingLogs]
  );

  const clearLogsState = useCallback(() => {
    setSmokeLogs([]);
    setCravingLogs([]);
  }, []);

  const value = useMemo<LogsContextValue>(
    () => ({
      smokeLogs,
      cravingLogs,
      todayCigarettes,
      resistedCravingsCount,
      loading,
      refreshLogs,
      addSmokeLog,
      editSmokeLog,
      removeSmokeLog,
      addCravingLog,
      editCravingLog,
      removeCravingLog,
      clearLogsState,
    }),
    [
      smokeLogs,
      cravingLogs,
      todayCigarettes,
      resistedCravingsCount,
      loading,
      refreshLogs,
      addSmokeLog,
      editSmokeLog,
      removeSmokeLog,
      addCravingLog,
      editCravingLog,
      removeCravingLog,
      clearLogsState,
    ]
  );

  return <LogsContext.Provider value={value}>{children}</LogsContext.Provider>;
}

export function useLogs(): LogsContextValue {
  const value = useContext(LogsContext);
  if (!value) throw new Error('useLogs must be used inside <LogsProvider>');
  return value;
}
