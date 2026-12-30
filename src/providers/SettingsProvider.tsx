import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { FullScreenMessage } from '@/components/FullScreenMessage';
import { useDatabase } from '@/db/DatabaseProvider';
import { loadSettings, saveSetting } from '@/db/settingsRepository';
import type { AppSettings, SettingKey } from '@/domain/settings';

interface SettingsContextValue {
  settings: AppSettings;
  /** Persists a setting, then updates state. Rejects if validation or saving fails. */
  updateSetting: <K extends SettingKey>(key: K, value: AppSettings[K]) => Promise<void>;
}

export const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const { db } = useDatabase();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadSettings(db)
      .then((s) => {
        if (!cancelled) setSettings(s);
      })
      .catch((error) => {
        console.error('[SmokeFree] Failed to load settings', error);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [db, attempt]);

  const updateSetting = useCallback(
    async <K extends SettingKey>(key: K, value: AppSettings[K]) => {
      await saveSetting(db, key, value);
      setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
    },
    [db]
  );

  const value = useMemo(
    () => (settings ? { settings, updateSetting } : null),
    [settings, updateSetting]
  );

  if (loadError) {
    return (
      <FullScreenMessage
        title="Settings unavailable"
        message="Your settings could not be loaded. Please try again."
        actionLabel="Try again"
        onAction={() => {
          setLoadError(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!value) return <FullScreenMessage loading title="Loading…" />;

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside <SettingsProvider>');
  return value;
}
