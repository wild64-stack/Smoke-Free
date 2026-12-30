/**
 * Pure domain helpers for the Craving SOS sanctuary, configurable resistance durations,
 * 8 coping strategies, timestamp-persisted active sessions, and personal quit reasons.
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

export const RESISTANCE_DURATION_PRESETS = [
  { label: '5 min', minutes: 5 },
  { label: '10 min', minutes: 10 },
  { label: '15 min', minutes: 15 },
  { label: '30 min', minutes: 30 },
  { label: '60 min', minutes: 60 },
] as const;

export const MIN_RESISTANCE_MINUTES = 1;
export const MAX_RESISTANCE_MINUTES = 180;

export interface CopingActivity {
  id: string;
  label: string;
  subtitle: string;
  guidance: string;
  icon:
    | 'leaf-outline'
    | 'water-outline'
    | 'walk-outline'
    | 'sparkles-outline'
    | 'headset-outline'
    | 'game-controller-outline'
    | 'navigate-outline'
    | 'body-outline';
}

export const COPING_ACTIVITIES: readonly CopingActivity[] = [
  {
    id: 'Guided breathing',
    label: 'Guided breathing',
    subtitle: 'Follow the 4-4-6 calming breath circle.',
    guidance: 'Let your shoulders drop and match your breath to the expanding and softening circle.',
    icon: 'leaf-outline',
  },
  {
    id: 'Drinking water',
    label: 'Drinking water',
    subtitle: 'Sip cool water slowly to reset your senses.',
    guidance: 'Pour a full glass of cool water. Take slow, deliberate sips and notice the cool sensation.',
    icon: 'water-outline',
  },
  {
    id: 'Taking a short walk',
    label: 'Taking a short walk',
    subtitle: 'Step away and move your body for a few minutes.',
    guidance: 'Walk briskly for a few minutes, focusing on your footsteps and steady breathing.',
    icon: 'walk-outline',
  },
  {
    id: 'Mindfulness',
    label: 'Mindfulness',
    subtitle: 'Ground yourself with 3-2-1 sensory awareness.',
    guidance: 'Notice 3 things you can see, 2 physical sensations you feel, and 1 calm sound around you.',
    icon: 'sparkles-outline',
  },
  {
    id: 'Listening to a short audio exercise',
    label: 'Short audio / calm script',
    subtitle: 'Slow spoken-pace self-guided calm cues.',
    guidance: 'Read slowly to yourself: "This urge is a temporary sensation. I can let it crest without acting on it."',
    icon: 'headset-outline',
  },
  {
    id: 'Distraction activities',
    label: 'Distraction activities',
    subtitle: 'Occupy your hands and mind with a quick task.',
    guidance: 'Message someone you trust, play a quick puzzle, or tidy one small area near you.',
    icon: 'game-controller-outline',
  },
  {
    id: 'Changing environment',
    label: 'Changing environment',
    subtitle: 'Leave the trigger room or social setting briefly.',
    guidance: 'Step into a different room or fresh air away from smoke cues until the urge softens.',
    icon: 'navigate-outline',
  },
  {
    id: 'Simple physical activities',
    label: 'Simple physical activities',
    subtitle: 'Stretch your neck, shoulders, or do light movement.',
    guidance: 'Roll your shoulders back 5 times, unclench your jaw, and stretch your arms overhead.',
    icon: 'body-outline',
  },
];

export const ENCOURAGING_MESSAGES = [
  'You do not have to fight the urge — just let it sit while the clock moves forward.',
  'Choosing to pause right now is already a real victory.',
  'Every minute you delay weakens the automatic smoking loop.',
  'Breathe gently. Notice where you feel the craving in your body, without judging it.',
  'Whatever you choose next, you are showing up for yourself in this moment.',
] as const;

export interface ActiveCravingSession {
  intensity: number;
  trigger: string | null;
  copingStrategy: string;
  targetDurationSeconds: number;
  startedAt: string;
  pausedAt: string | null;
  accumulatedPausedSeconds: number;
}

export interface QuitReason {
  id: number;
  reason: string;
  createdAt: string;
}

export function validateCustomDurationMinutes(
  minutes: number
): { valid: true; seconds: number } | { valid: false; error: string } {
  if (!Number.isInteger(minutes) || minutes < MIN_RESISTANCE_MINUTES || minutes > MAX_RESISTANCE_MINUTES) {
    return {
      valid: false,
      error: `Enter a whole number between ${MIN_RESISTANCE_MINUTES} and ${MAX_RESISTANCE_MINUTES} minutes.`,
    };
  }
  return { valid: true, seconds: minutes * 60 };
}

/**
 * Pure timestamp-based elapsed seconds for an active craving session.
 * Survives app minimisation, closing, and Android device restarts accurately.
 */
export function computeSessionElapsedSeconds(
  session: ActiveCravingSession,
  now: Date = new Date()
): number {
  const startMs = Date.parse(session.startedAt);
  if (Number.isNaN(startMs)) return 0;

  const effectiveNowMs = session.pausedAt ? Date.parse(session.pausedAt) : now.getTime();
  if (Number.isNaN(effectiveNowMs)) return 0;

  const rawElapsedSec = Math.floor((effectiveNowMs - startMs) / 1000);
  return Math.max(0, rawElapsedSec - Math.max(0, session.accumulatedPausedSeconds));
}

export function computeSessionRemainingSeconds(
  session: ActiveCravingSession,
  now: Date = new Date()
): number {
  const elapsed = computeSessionElapsedSeconds(session, now);
  return Math.max(0, session.targetDurationSeconds - elapsed);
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
