/**
 * Personalised gradual reduction taper schedule, historical target lookup,
 * and contextual post-log feedback.
 */
import type { FeedbackTone } from '@/components/ActionBanner';

import { type UserProfile, addDaysYMD, formatDisplayDate } from './profile';

export interface ReductionTargetRecord {
  id: number;
  effectiveDateKey: string;
  dailyTargetCigs: number;
  createdAt: string;
}

export interface TaperStep {
  weekNumber: number;
  startDateKey: string;
  label: string;
  dailyTarget: number;
  isCurrent: boolean;
  isQuitWeek: boolean;
}

export interface ReductionPlan {
  daysUntilQuit: number;
  totalWeeks: number;
  currentStepTarget: number;
  nextStepTarget: number | null;
  nextStepDateKey: string | null;
  steps: TaperStep[];
}

export function computeReductionPlan(profile: UserProfile, now: Date = new Date()): ReductionPlan {
  const startTarget = Math.max(1, profile.dailyTargetCigs || profile.baselineCigsPerDay);
  const quitDate = new Date(profile.quitDate);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const quitStart = Number.isNaN(quitDate.getTime())
    ? null
    : new Date(quitDate.getFullYear(), quitDate.getMonth(), quitDate.getDate());
  const daysUntilQuit = quitStart
    ? Math.max(0, Math.round((quitStart.getTime() - todayStart.getTime()) / 86_400_000))
    : 28;

  const totalWeeks = Math.min(12, Math.max(1, Math.ceil(daysUntilQuit / 7)));
  const steps: TaperStep[] = [];

  for (let i = 0; i < totalWeeks; i += 1) {
    const startDateKey = addDaysYMD(todayStart, i * 7);
    const isLast = i === totalWeeks - 1;
    const ratioRemaining = totalWeeks === 1 ? 0 : 1 - i / (totalWeeks - 1);
    const dailyTarget = isLast ? 0 : Math.max(1, Math.round(startTarget * ratioRemaining));

    steps.push({
      weekNumber: i + 1,
      startDateKey,
      label: isLast ? `Target quit · ${formatDisplayDate(`${startDateKey}T00:00:00`)}` : `Week ${i + 1}`,
      dailyTarget,
      isCurrent: i === 0,
      isQuitWeek: isLast,
    });
  }

  const nextStep = steps.find((s, idx) => idx > 0 && s.dailyTarget < startTarget) ?? null;

  return {
    daysUntilQuit,
    totalWeeks,
    currentStepTarget: steps[0]?.dailyTarget ?? startTarget,
    nextStepTarget: nextStep ? nextStep.dailyTarget : null,
    nextStepDateKey: nextStep ? nextStep.startDateKey : null,
    steps,
  };
}

/**
 * Resolves the daily cigarette allowance that applied on a given YYYY-MM-DD date.
 * Uses the most recent record with effectiveDateKey <= dateKey, falling back to fallbackTarget.
 */
export function resolveTargetForDate(
  dateKey: string,
  history: readonly ReductionTargetRecord[],
  fallbackTarget: number
): number {
  let chosen: ReductionTargetRecord | null = null;
  for (const record of history) {
    if (record.effectiveDateKey <= dateKey) {
      if (
        !chosen ||
        record.effectiveDateKey > chosen.effectiveDateKey ||
        (record.effectiveDateKey === chosen.effectiveDateKey && record.id > chosen.id)
      ) {
        chosen = record;
      }
    }
  }
  return chosen ? chosen.dailyTargetCigs : fallbackTarget;
}

/** Generates supportive, honest post-log feedback based on today's total vs allowance. */
export function buildSmokeLogFeedback(
  loggedCount: number,
  smokedTodayAfterLog: number,
  dailyAllowance: number,
  isReduce: boolean
): { title: string; message: string; tone: FeedbackTone } {
  if (!isReduce) {
    return {
      title: 'Slip recorded honestly',
      message: 'Your lifetime achievements and savings remain intact.',
      tone: 'gentle',
    };
  }

  const remaining = dailyAllowance - smokedTodayAfterLog;
  if (remaining > 0) {
    return {
      title: `Logged ${loggedCount} cigarette${loggedCount === 1 ? '' : 's'}`,
      message: `${remaining} remaining in today's allowance (${smokedTodayAfterLog}/${dailyAllowance}).`,
      tone: 'info',
    };
  }
  if (remaining === 0) {
    return {
      title: `Reached today's allowance (${dailyAllowance}/${dailyAllowance})`,
      message: 'Consider Craving SOS if another urge comes up today.',
      tone: 'info',
    };
  }
  return {
    title: `${Math.abs(remaining)} over today's allowance`,
    message: 'Tomorrow is a fresh day — every cigarette you delay still counts.',
    tone: 'gentle',
  };
}
