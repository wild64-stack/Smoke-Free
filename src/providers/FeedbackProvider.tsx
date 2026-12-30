import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { ActionBanner, type FeedbackMessage } from '@/components/ActionBanner';

interface FeedbackContextValue {
  showFeedback: (feedback: FeedbackMessage) => void;
  dismissFeedback: () => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const AUTO_DISMISS_MS = 3400;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissFeedback = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFeedback(null);
  }, []);

  const showFeedback = useCallback((next: FeedbackMessage) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setFeedback(next);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setFeedback(null);
    }, AUTO_DISMISS_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo<FeedbackContextValue>(
    () => ({ showFeedback, dismissFeedback }),
    [showFeedback, dismissFeedback]
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {feedback ? <ActionBanner feedback={feedback} onDismiss={dismissFeedback} /> : null}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const value = useContext(FeedbackContext);
  if (!value) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return value;
}
