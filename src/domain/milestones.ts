/**
 * Canonical 12+ stage smoke-free milestone progression.
 * Educational health notes are general population information, never medical guarantees.
 */

export interface TimeMilestone {
  id: string;
  label: string;
  minutes: number;
  healthNote: string;
}

export interface MilestoneRecord {
  milestoneId: string;
  reachedAt: string;
}

export const TIME_MILESTONES: readonly TimeMilestone[] = [
  {
    id: '30m',
    label: '30 minutes',
    minutes: 30,
    healthNote: 'Within 20–30 minutes, heart rate and blood pressure often begin to ease toward resting levels.',
  },
  {
    id: '1h',
    label: '1 hour',
    minutes: 60,
    healthNote: 'Your first full smoke-free hour proves you can pause and let an initial routine pass.',
  },
  {
    id: '3h',
    label: '3 hours',
    minutes: 3 * 60,
    healthNote: 'Three hours clear is a meaningful early win as nicotine levels begin to decline.',
  },
  {
    id: '6h',
    label: '6 hours',
    minutes: 6 * 60,
    healthNote: 'Half a waking day without smoking — carbon monoxide levels are steadily dropping.',
  },
  {
    id: '12h',
    label: '12 hours',
    minutes: 12 * 60,
    healthNote: 'By 12 hours, blood carbon monoxide levels typically move back toward normal.',
  },
  {
    id: '24h',
    label: '24 hours',
    minutes: 24 * 60,
    healthNote: 'One full day smoke-free is a major behavioural milestone across a complete daily cycle.',
  },
  {
    id: '3d',
    label: '3 days',
    minutes: 3 * 24 * 60,
    healthNote: 'Around 72 hours, airways often begin to relax and breathing may start feeling easier.',
  },
  {
    id: '7d',
    label: '7 days',
    minutes: 7 * 24 * 60,
    healthNote: 'One full week smoke-free shows real resilience across both weekday and weekend triggers.',
  },
  {
    id: '14d',
    label: '14 days',
    minutes: 14 * 24 * 60,
    healthNote: 'Over 2 to 12 weeks, circulation and lung function gradually improve for many people.',
  },
  {
    id: '30d',
    label: '30 days',
    minutes: 30 * 24 * 60,
    healthNote: 'One full month smoke-free builds lasting habits and noticeable everyday energy gains.',
  },
  {
    id: '60d',
    label: '60 days',
    minutes: 60 * 24 * 60,
    healthNote: 'Two months smoke-free — smoke-free routines are becoming your new normal.',
  },
  {
    id: '90d',
    label: '90 days',
    minutes: 90 * 24 * 60,
    healthNote: 'By 3 months, coughing and shortness of breath often continue to ease.',
  },
  {
    id: '180d',
    label: '6 months',
    minutes: 180 * 24 * 60,
    healthNote: 'Six months smoke-free demonstrates sustained strength through seasonal and life stressors.',
  },
  {
    id: '1y',
    label: '1 year',
    minutes: 365 * 24 * 60,
    healthNote: 'At 1 year smoke-free, long-term cardiovascular risk is substantially lower than for ongoing smokers.',
  },
];

export function evaluateMilestones(
  totalMinutes: number,
  persistedRecords: readonly MilestoneRecord[] = []
): {
  currentMilestone: TimeMilestone | null;
  nextMilestone: TimeMilestone | null;
  milestoneProgress: number;
  countdownMinutes: number;
  newlyReachedIds: string[];
  healthHighlight: string;
} {
  const safeMinutes = Math.max(0, Number.isFinite(totalMinutes) ? totalMinutes : 0);
  const persistedSet = new Set(persistedRecords.map((r) => r.milestoneId));

  let current: TimeMilestone | null = null;
  let next: TimeMilestone | null = null;
  const newlyReachedIds: string[] = [];

  for (const milestone of TIME_MILESTONES) {
    if (safeMinutes >= milestone.minutes) {
      current = milestone;
      if (!persistedSet.has(milestone.id)) {
        newlyReachedIds.push(milestone.id);
      }
    } else if (!next) {
      next = milestone;
    }
  }

  let progress = 1;
  let countdownMinutes = 0;
  if (next) {
    const startMin = current ? current.minutes : 0;
    const span = Math.max(1, next.minutes - startMin);
    progress = Math.min(1, Math.max(0, (safeMinutes - startMin) / span));
    countdownMinutes = Math.max(0, next.minutes - safeMinutes);
  }

  const healthHighlight = current
    ? current.healthNote
    : 'Your body begins responding within the first 20–30 minutes after your last cigarette.';

  return {
    currentMilestone: current,
    nextMilestone: next,
    milestoneProgress: progress,
    countdownMinutes,
    newlyReachedIds,
    healthHighlight,
  };
}
