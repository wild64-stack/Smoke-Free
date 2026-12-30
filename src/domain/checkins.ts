/**
 * 3-question daily accountability check-in domain and validation.
 */

export const FEELING_OPTIONS = [
  'Strong',
  'Hopeful',
  'Steady',
  'Challenged',
  'Struggling',
] as const;

export const CRAVING_MANAGEMENT_OPTIONS = [
  'No cravings today',
  'Used breathing / SOS',
  'Distracted myself',
  'Stayed busy',
  'Had a tough moment',
] as const;

export const DAILY_GOAL_PRESETS = [
  'Stay completely smoke-free',
  "Stay within today's allowance",
  'Pause 5 min before any urge',
  'Protect my evening routine',
] as const;

export interface DailyCheckin {
  id: number;
  dateKey: string;
  feeling: string;
  cravingManagement: string;
  todayGoal: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailyCheckinInput {
  feeling: string;
  cravingManagement: string;
  todayGoal: string;
  note?: string | null;
}

export type CheckinValidationErrors = Partial<
  Record<'feeling' | 'cravingManagement' | 'todayGoal' | 'note', string>
>;

export interface ValidatedDailyCheckin {
  feeling: string;
  cravingManagement: string;
  todayGoal: string;
  note: string | null;
}

export function validateDailyCheckinInput(
  input: DailyCheckinInput
): { valid: true; data: ValidatedDailyCheckin } | { valid: false; errors: CheckinValidationErrors } {
  const errors: CheckinValidationErrors = {};

  const feeling = input.feeling.trim();
  if (!feeling || feeling.length > 40) {
    errors.feeling = 'Please select how you are feeling today.';
  }

  const cravingManagement = input.cravingManagement.trim();
  if (!cravingManagement || cravingManagement.length > 60) {
    errors.cravingManagement = 'Please select how you managed cravings.';
  }

  const todayGoal = input.todayGoal.trim();
  if (!todayGoal) {
    errors.todayGoal = 'Choose or write a short goal for today.';
  } else if (todayGoal.length > 120) {
    errors.todayGoal = 'Keep your daily goal to 120 characters or fewer.';
  }

  const rawNote = input.note?.trim() ?? '';
  if (rawNote.length > 240) {
    errors.note = 'Reflection note must be 240 characters or fewer.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      feeling,
      cravingManagement,
      todayGoal,
      note: rawNote.length > 0 ? rawNote : null,
    },
  };
}
