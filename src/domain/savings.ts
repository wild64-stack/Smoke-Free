/**
 * Financial savings domain: projections, goal validation and completion progress.
 * All monetary amounts are stored as integer minor units (kobo for NGN).
 */
import { type UserProfile, estimateSpendKobo } from './profile';

export interface SavingsGoal {
  id: number;
  title: string;
  targetKobo: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalInput {
  title: string;
  targetNaira: number;
}

export type SavingsGoalValidationErrors = Partial<Record<'title' | 'targetNaira', string>>;

export interface ValidatedSavingsGoal {
  title: string;
  targetKobo: number;
}

export interface SavingsBreakdown {
  totalSavedKobo: number;
  weeklyProjectedKobo: number;
  monthlyProjectedKobo: number;
  annualProjectedKobo: number;
}

export interface GoalProgress {
  ratio: number;
  percent: number;
  remainingKobo: number;
  reached: boolean;
}

export function validateSavingsGoalInput(
  input: SavingsGoalInput
):
  | { valid: true; data: ValidatedSavingsGoal }
  | { valid: false; errors: SavingsGoalValidationErrors } {
  const errors: SavingsGoalValidationErrors = {};

  const title = input.title.trim();
  if (title.length === 0) {
    errors.title = 'Enter a short name for your goal.';
  } else if (title.length > 60) {
    errors.title = 'Goal name must be 60 characters or fewer.';
  }

  if (
    !Number.isFinite(input.targetNaira) ||
    input.targetNaira <= 0 ||
    input.targetNaira > 100_000_000
  ) {
    errors.targetNaira = 'Enter an amount greater than ₦0.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      title,
      targetKobo: Math.round(input.targetNaira * 100),
    },
  };
}

export function computeSavingsBreakdown(
  profile: UserProfile,
  totalSavedKobo: number
): SavingsBreakdown {
  return {
    totalSavedKobo: Math.max(0, Math.round(totalSavedKobo)),
    weeklyProjectedKobo: estimateSpendKobo(
      profile.baselineCigsPerDay,
      profile.cigsPerPack,
      profile.packPriceKobo,
      7
    ),
    monthlyProjectedKobo: estimateSpendKobo(
      profile.baselineCigsPerDay,
      profile.cigsPerPack,
      profile.packPriceKobo,
      30
    ),
    annualProjectedKobo: estimateSpendKobo(
      profile.baselineCigsPerDay,
      profile.cigsPerPack,
      profile.packPriceKobo,
      365
    ),
  };
}

export function computeGoalProgress(totalSavedKobo: number, targetKobo: number): GoalProgress {
  if (!Number.isFinite(targetKobo) || targetKobo <= 0) {
    return { ratio: 0, percent: 0, remainingKobo: 0, reached: false };
  }
  const safeSaved = Math.max(0, Math.round(totalSavedKobo));
  const ratio = Math.min(1, safeSaved / targetKobo);
  return {
    ratio,
    percent: Math.round(ratio * 100),
    remainingKobo: Math.max(0, targetKobo - safeSaved),
    reached: safeSaved >= targetKobo,
  };
}
