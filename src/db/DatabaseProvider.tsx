import { type SQLiteDatabase, openDatabaseAsync } from 'expo-sqlite';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { FullScreenMessage } from '@/components/FullScreenMessage';

import { runMigrations } from './migrations';
import type { Database } from './types';

export const DATABASE_NAME = 'smokefree.db';

interface DatabaseContextValue {
  db: Database;
  schemaVersion: number;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

/** Wraps expo-sqlite in the small Database interface used across the app. */
export function adaptSQLiteDatabase(db: SQLiteDatabase): Database {
  return {
    execAsync: (source) => db.execAsync(source),
    runAsync: (source, params) => db.runAsync(source, params),
    getFirstAsync: <T,>(source: string, params: Parameters<Database['runAsync']>[1]) =>
      db.getFirstAsync<T>(source, params),
    getAllAsync: <T,>(source: string, params: Parameters<Database['runAsync']>[1]) =>
      db.getAllAsync<T>(source, params),
  };
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; value: DatabaseContextValue }
  | { status: 'error'; message: string };

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const handleRef = useRef<SQLiteDatabase | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        if (!handleRef.current) {
          handleRef.current = await openDatabaseAsync(DATABASE_NAME);
        }
        const db = adaptSQLiteDatabase(handleRef.current);
        const schemaVersion = await runMigrations(db);
        if (!cancelled) setState({ status: 'ready', value: { db, schemaVersion } });
      } catch (error) {
        console.error('[SmokeFree] Database initialisation failed', error);
        if (!cancelled) {
          setState({
            status: 'error',
            message:
              error instanceof Error && error.message.includes('newer than this app')
                ? error.message
                : 'Your data could not be loaded. Nothing has been deleted. Please try again.',
          });
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  if (state.status === 'loading') {
    return <FullScreenMessage loading title="Loading SmokeFree…" />;
  }
  if (state.status === 'error') {
    return (
      <FullScreenMessage
        title="Something went wrong"
        message={state.message}
        actionLabel="Try again"
        onAction={retry}
      />
    );
  }
  return <DatabaseContext.Provider value={state.value}>{children}</DatabaseContext.Provider>;
}

export function useDatabase(): DatabaseContextValue {
  const value = useContext(DatabaseContext);
  if (!value) throw new Error('useDatabase must be used inside <DatabaseProvider>');
  return value;
}
