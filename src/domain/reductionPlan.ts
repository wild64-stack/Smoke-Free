/**
 * Personalised gradual reduction taper schedule.
 * Steps daily allowance down linearly toward 0 by the user's target quit date.
 */
import { type UserProfile, addDaysYMD, formatDisplayDate } from './profile';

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

  return {
    daysUntilQuit,
    totalWeeks,
    currentStepTarget: steps[0]?.dailyTarget ?? startTarget,
    steps,
  };
}
