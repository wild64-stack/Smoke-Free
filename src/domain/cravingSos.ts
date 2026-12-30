/**
 * Pure domain helpers for the 7-step Craving SOS sanctuary and personal quit reasons.
 */

export type BreathPhaseKey = 'inhale' | 'hold' | 'exhale';

export interface BreathPhase {
  key: BreathPhaseKey;
  label: string;
  instruction: string;
  durationSec: number;
}

/** 4-4-6 calming breathing cadence (14 seconds per full cycle). */
export const BREATHING_PHASES: readonly BreathPhase[] = [
  { key: 'inhale', label: 'Breathe in', instruction: 'Inhale slowly through your nose', durationSec: 4 },
  { key: 'hold', label: 'Hold gently', instruction: 'Rest softly with full lungs', durationSec: 4 },
  { key: 'exhale', label: 'Breathe out', instruction: 'Release slowly through your mouth', durationSec: 6 },
];

export const BREATHING_CYCLE_SECONDS = BREATHING_PHASES.reduce((acc, p) => acc + p.durationSec, 0);

export const DEFAULT_BREATHING_SESSION_SECONDS = 70; // 5 full 14-second cycles
export const FIVE_MINUTE_TIMER_SECONDS = 300;

export interface DistractionActivity {
  id: string;
  title: string;
  subtitle: string;
  icon: 'water-outline' | 'walk-outline' | 'chatbubble-ellipses-outline' | 'body-outline' | 'musical-notes-outline' | 'cafe-outline';
}

export const DISTRACTION_ACTIVITIES: readonly DistractionActivity[] = [
  {
    id: 'water',
    title: 'Drink a glass of cool water',
    subtitle: 'Sip slowly to give your hands and mouth a calm reset.',
    icon: 'water-outline',
  },
  {
    id: 'walk',
    title: 'Change your surroundings',
    subtitle: 'Stand up, step into another room, or take a brief walk.',
    icon: 'walk-outline',
  },
  {
    id: 'stretch',
    title: 'Drop your shoulders & stretch',
    subtitle: 'Release tension in your jaw, neck, and hands for 60 seconds.',
    icon: 'body-outline',
  },
  {
    id: 'message',
    title: 'Message someone you trust',
    subtitle: 'A quick two-minute chat shifts focus away from the urge.',
    icon: 'chatbubble-ellipses-outline',
  },
  {
    id: 'music',
    title: 'Play one favourite song',
    subtitle: 'Focus on the rhythm until the track finishes.',
    icon: 'musical-notes-outline',
  },
  {
    id: 'tea',
    title: 'Make tea or chew a mint',
    subtitle: 'Replace the familiar ritual with something refreshing.',
    icon: 'cafe-outline',
  },
];

export interface QuitReason {
  id: number;
  reason: string;
  createdAt: string;
}

export function getBreathingPhaseAt(elapsedSeconds: number): {
  phase: BreathPhase;
  secondsRemainingInPhase: number;
} {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  let pos = safe % BREATHING_CYCLE_SECONDS;
  for (const phase of BREATHING_PHASES) {
    if (pos < phase.durationSec) {
      return {
        phase,
        secondsRemainingInPhase: phase.durationSec - pos,
      };
    }
    pos -= phase.durationSec;
  }
  const fallback = BREATHING_PHASES[0];
  return { phase: fallback, secondsRemainingInPhase: fallback.durationSec };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function validateQuitReason(
  raw: string
): { valid: true; reason: string } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'Write a short personal reason to remember.' };
  }
  if (trimmed.length > 120) {
    return { valid: false, error: 'Keep your reason to 120 characters or fewer.' };
  }
  return { valid: true, reason: trimmed };
}
