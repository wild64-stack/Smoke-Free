/**
 * User profile domain: cessation modes, validation, date helpers and cost estimates.
 * Pure TypeScript with no React or database imports.
 */

export const QUIT_MODES = ['reduce', 'quit_now', 'already_quit'] as const;
export type QuitMode = (typeof QUIT_MODES)[number];

export interface UserProfile {
  displayName: string;
  quitMode: QuitMode;
  baselineCigsPerDay: number;
  cigsPerPack: number;
  /** Stored as integer kobo (100 kobo = ₦1) to avoid floating-point drift. */
  packPriceKobo: number;
  /** ISO-8601 timestamp representing quit start (quit_now/already_quit) or target quit date (reduce). */
  quitDate: string;
  /** Daily cigarette allowance for gradual reduction; 0 for quit_now and already_quit. */
  dailyTargetCigs: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileInput {
  displayName: string;
  quitMode: QuitMode;
  baselineCigsPerDay: number;
  cigsPerPack: number;
  /** Price per pack in major currency units (Naira). Converted to kobo on save. */
  packPriceNaira: number;
  /** ISO timestamp or YYYY-MM-DD date string. */
  quitDate: string;
  dailyTargetCigs?: number;
}

export type ProfileField =
  | 'displayName'
  | 'quitMode'
  | 'baselineCigsPerDay'
  | 'cigsPerPack'
  | 'packPriceNaira'
  | 'quitDate'
  | 'dailyTargetCigs';

export type ProfileValidationErrors = Partial<Record<ProfileField, string>>;

export interface ValidatedProfileData {
  displayName: string;
  quitMode: QuitMode;
  baselineCigsPerDay: number;
  cigsPerPack: number;
  packPriceKobo: number;
  quitDate: string;
  dailyTargetCigs: number;
}

export const QUIT_MODE_LABELS: Record<QuitMode, string> = {
  reduce: 'Gradual reduction',
  quit_now: 'Quit immediately',
  already_quit: 'Already smoke-free',
};

export function isQuitMode(value: unknown): value is QuitMode {
  return typeof value === 'string' && (QUIT_MODES as readonly string[]).includes(value);
}

/** Formats a Date as local YYYY-MM-DD for date inputs and display. */
export function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Returns a local YYYY-MM-DD string offset by `days` from `base`. */
export function addDaysYMD(base: Date, days: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return formatDateYMD(copy);
}

/**
 * Strictly parses a YYYY-MM-DD string into a local midnight Date.
 * Returns null for invalid dates such as 2026-02-30.
 */
export function parseYMD(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function parseQuitDateToISO(raw: string): { iso: string; dayStart: Date } | null {
  const trimmed = raw.trim();
  const ymd = parseYMD(trimmed);
  if (ymd) {
    return { iso: ymd.toISOString(), dayStart: ymd };
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const dayStart = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  return { iso: parsed.toISOString(), dayStart };
}

/** Suggests a realistic starting daily target when reducing. */
export function defaultDailyTarget(baselineCigsPerDay: number): number {
  if (!Number.isFinite(baselineCigsPerDay) || baselineCigsPerDay <= 1) return 1;
  return Math.max(1, Math.floor(baselineCigsPerDay * 0.8));
}

export function validateProfileInput(
  input: ProfileInput,
  now: Date = new Date()
): { valid: true; data: ValidatedProfileData } | { valid: false; errors: ProfileValidationErrors } {
  const errors: ProfileValidationErrors = {};

  const displayName = input.displayName.trim();
  if (displayName.length === 0) {
    errors.displayName = 'Please enter your first name or a nickname.';
  } else if (displayName.length > 40) {
    errors.displayName = 'Name must be 40 characters or fewer.';
  }

  if (!isQuitMode(input.quitMode)) {
    errors.quitMode = 'Please choose a quitting approach.';
  }

  if (
    !Number.isInteger(input.baselineCigsPerDay) ||
    input.baselineCigsPerDay < 1 ||
    input.baselineCigsPerDay > 100
  ) {
    errors.baselineCigsPerDay = 'Enter a whole number between 1 and 100.';
  }

  if (
    !Number.isInteger(input.cigsPerPack) ||
    input.cigsPerPack < 1 ||
    input.cigsPerPack > 100
  ) {
    errors.cigsPerPack = 'Enter a whole number between 1 and 100.';
  }

  if (
    !Number.isFinite(input.packPriceNaira) ||
    input.packPriceNaira <= 0 ||
    input.packPriceNaira > 1_000_000
  ) {
    errors.packPriceNaira = 'Enter a pack price greater than ₦0.';
  }

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parsedDate = parseQuitDateToISO(input.quitDate);
  if (!parsedDate) {
    errors.quitDate = 'Enter a valid date in YYYY-MM-DD format.';
  } else if (input.quitMode === 'already_quit' && parsedDate.dayStart.getTime() > todayStart.getTime()) {
    errors.quitDate = 'Quit date cannot be in the future.';
  } else if (input.quitMode === 'reduce' && parsedDate.dayStart.getTime() < todayStart.getTime()) {
    errors.quitDate = 'Target quit date should be today or in the future.';
  }

  let dailyTargetCigs = 0;
  if (input.quitMode === 'reduce') {
    const rawTarget =
      input.dailyTargetCigs !== undefined
        ? input.dailyTargetCigs
        : defaultDailyTarget(input.baselineCigsPerDay);

    if (
      !Number.isInteger(rawTarget) ||
      rawTarget < 1 ||
      (Number.isInteger(input.baselineCigsPerDay) && rawTarget > input.baselineCigsPerDay)
    ) {
      errors.dailyTargetCigs = `Enter a whole number between 1 and ${Math.max(1, input.baselineCigsPerDay)}.`;
    } else {
      dailyTargetCigs = rawTarget;
    }
  }

  if (Object.keys(errors).length > 0 || !parsedDate) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      displayName,
      quitMode: input.quitMode,
      baselineCigsPerDay: input.baselineCigsPerDay,
      cigsPerPack: input.cigsPerPack,
      packPriceKobo: Math.round(input.packPriceNaira * 100),
      quitDate: parsedDate.iso,
      dailyTargetCigs,
    },
  };
}

/** Estimated cost per cigarette in kobo (fractional, rounded when summed). */
export function estimateSpendKobo(
  baselineCigsPerDay: number,
  cigsPerPack: number,
  packPriceKobo: number,
  days: number
): number {
  if (
    !Number.isFinite(baselineCigsPerDay) ||
    !Number.isFinite(cigsPerPack) ||
    !Number.isFinite(packPriceKobo) ||
    cigsPerPack <= 0 ||
    days <= 0
  ) {
    return 0;
  }
  return Math.round(((baselineCigsPerDay * days) / cigsPerPack) * packPriceKobo);
}

/** Friendly human-readable date (e.g. "29 Dec 2026"). */
export function formatDisplayDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
