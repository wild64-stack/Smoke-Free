/**
 * Pure behavioural insights engine with strict data-sufficiency thresholds
 * and unified chronological experience journal builder.
 */
import type { DailyCheckin } from './checkins';
import type { CravingLog, SmokeLog } from './logs';

export type TimeOfDayBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface PersonalInsight {
  id: string;
  title: string;
  body: string;
  icon: 'shield-checkmark-outline' | 'pulse-outline' | 'time-outline' | 'leaf-outline';
}

export type JournalFilter = 'all' | 'checkins' | 'cravings' | 'logs';

export type JournalItem =
  | { kind: 'checkin'; sortIso: string; data: DailyCheckin }
  | { kind: 'craving'; sortIso: string; data: CravingLog }
  | { kind: 'smoke'; sortIso: string; data: SmokeLog };

export function classifyTimeOfDay(iso: string): TimeOfDayBucket | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

function topCount(values: readonly string[]): { value: string; count: number } | null {
  const counts = new Map<string, number>();
  for (const val of values) {
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }
  let best: { value: string; count: number } | null = null;
  for (const [value, count] of counts.entries()) {
    if (!best || count > best.count) {
      best = { value, count };
    }
  }
  return best;
}

/**
 * Generates plain-language behavioural insights ONLY when supported by sufficient data:
 * - Resistance rate: >= 3 recorded cravings
 * - Top trigger: >= 3 cravings with triggers & top trigger count >= 2
 * - Time-of-day cluster: >= 5 recorded cravings & top bucket >= 40%
 * - Effective coping strategy: >= 3 resisted cravings with copingStrategy & top count >= 2
 */
export function computeCravingInsights(cravingLogs: readonly CravingLog[]): PersonalInsight[] {
  const insights: PersonalInsight[] = [];

  if (cravingLogs.length >= 3) {
    const resisted = cravingLogs.filter((c) => c.resisted).length;
    const pct = Math.round((resisted / cravingLogs.length) * 100);
    insights.push({
      id: 'resistance_rate',
      title: 'Craving resistance',
      body: `You successfully resisted ${resisted} of your ${cravingLogs.length} recorded cravings (${pct}%).`,
      icon: 'shield-checkmark-outline',
    });
  }

  const triggers = cravingLogs
    .map((c) => c.trigger)
    .filter((t): t is string => Boolean(t && t.trim().length > 0));
  if (triggers.length >= 3) {
    const topTrigger = topCount(triggers);
    if (topTrigger && topTrigger.count >= 2) {
      insights.push({
        id: 'top_trigger',
        title: 'Most common trigger',
        body: `${topTrigger.value} was your most frequently recorded trigger (${topTrigger.count} times).`,
        icon: 'pulse-outline',
      });
    }
  }

  if (cravingLogs.length >= 5) {
    const buckets = cravingLogs
      .map((c) => classifyTimeOfDay(c.loggedAt))
      .filter((b): b is TimeOfDayBucket => b !== null);
    const topBucket = topCount(buckets);
    if (topBucket && topBucket.count / buckets.length >= 0.4) {
      insights.push({
        id: 'time_of_day',
        title: 'Peak craving window',
        body: `Your cravings most frequently occur in the ${topBucket.value}. Planning a coping tool ahead of time can help.`,
        icon: 'time-outline',
      });
    }
  }

  const resistedCopings = cravingLogs
    .filter((c) => c.resisted && c.copingStrategy && c.copingStrategy.trim().length > 0)
    .map((c) => c.copingStrategy as string);
  if (resistedCopings.length >= 3) {
    const topCoping = topCount(resistedCopings);
    if (topCoping && topCoping.count >= 2) {
      insights.push({
        id: 'effective_coping',
        title: 'Helpful coping strategy',
        body: `${topCoping.value} has been one of your most successful coping strategies (${topCoping.count} cravings resisted).`,
        icon: 'leaf-outline',
      });
    }
  }

  return insights;
}

export function buildUnifiedJournal(
  checkins: readonly DailyCheckin[],
  cravings: readonly CravingLog[],
  smokes: readonly SmokeLog[],
  filter: JournalFilter = 'all'
): JournalItem[] {
  const items: JournalItem[] = [];

  if (filter === 'all' || filter === 'checkins') {
    for (const c of checkins) {
      items.push({ kind: 'checkin', sortIso: c.updatedAt || c.createdAt, data: c });
    }
  }
  if (filter === 'all' || filter === 'cravings') {
    for (const c of cravings) {
      items.push({ kind: 'craving', sortIso: c.loggedAt, data: c });
    }
  }
  if (filter === 'all' || filter === 'logs') {
    for (const s of smokes) {
      items.push({ kind: 'smoke', sortIso: s.loggedAt, data: s });
    }
  }

  items.sort((a, b) => (a.sortIso < b.sortIso ? 1 : a.sortIso > b.sortIso ? -1 : 0));
  return items;
}
