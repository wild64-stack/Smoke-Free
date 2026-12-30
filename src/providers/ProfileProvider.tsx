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
import { loadProfile, saveProfile } from '@/db/profileRepository';
import { recordReductionTarget } from '@/db/reductionRepository';
import { type ProfileInput, type UserProfile, formatDateYMD } from '@/domain/profile';

interface ProfileContextValue {
  profile: UserProfile | null;
  hasCompletedOnboarding: boolean;
  saveUserProfile: (input: ProfileInput) => Promise<UserProfile>;
  clearProfileState: () => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { db } = useDatabase();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadProfile(db)
      .then((result) => {
        if (!cancelled) {
          setProfile(result);
          setLoaded(true);
        }
      })
      .catch((error) => {
        console.error('[SmokeFree] Failed to load profile', error);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [db, attempt]);

  const saveUserProfile = useCallback(
    async (input: ProfileInput) => {
      const now = new Date();
      const saved = await saveProfile(db, input, now);
      if (saved.quitMode === 'reduce') {
        await recordReductionTarget(db, formatDateYMD(now), saved.dailyTargetCigs, now).catch(
          (error) => console.error('[SmokeFree] Failed to record reduction target history', error)
        );
      }
      setProfile(saved);
      return saved;
    },
    [db]
  );

  const clearProfileState = useCallback(() => {
    setProfile(null);
  }, []);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      hasCompletedOnboarding: profile !== null,
      saveUserProfile,
      clearProfileState,
    }),
    [profile, saveUserProfile, clearProfileState]
  );

  if (loadError) {
    return (
      <FullScreenMessage
        title="Profile unavailable"
        message="Your profile could not be loaded. Please try again."
        actionLabel="Try again"
        onAction={() => {
          setLoadError(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  if (!loaded) {
    return <FullScreenMessage loading title="Preparing your space…" />;
  }

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile must be used inside <ProfileProvider>');
  return value;
}
