import { StyleSheet, View } from 'react-native';

import type { DailyActivityPoint } from '@/domain/stats';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { AppText } from './AppText';

interface WeeklyBarChartProps {
  data: readonly DailyActivityPoint[];
  mode: 'reduce' | 'smoke_free';
}

const MAX_BAR_HEIGHT = 88;
const MIN_BAR_HEIGHT = 8;

export function WeeklyBarChart({ data, mode }: WeeklyBarChartProps) {
  const { colors } = useTheme();

  const maxCount = Math.max(
    1,
    ...data.map((d) => Math.max(d.count, d.target))
  );

  return (
    <View style={styles.row} accessibilityLabel="Last 7 days activity chart">
      {data.map((item) => {
        const isSmokeFreeDay = mode === 'smoke_free' && item.count === 0;
        const barHeight = isSmokeFreeDay
          ? MAX_BAR_HEIGHT
          : Math.max(MIN_BAR_HEIGHT, Math.round((item.count / maxCount) * MAX_BAR_HEIGHT));

        const barColor =
          mode === 'smoke_free'
            ? item.count === 0
              ? item.isToday
                ? colors.primary
                : colors.secondary
              : colors.coral
            : item.metGoal
              ? item.isToday
                ? colors.primary
                : colors.secondary
              : colors.coral;

        return (
          <View
            key={item.dateKey}
            style={styles.col}
            accessible
            accessibilityLabel={`${item.weekdayLabel}: ${item.count} cigarette${item.count === 1 ? '' : 's'}`}
          >
            <AppText variant="caption" color="textMuted" tabular>
              {mode === 'smoke_free' && item.count === 0 ? '✓' : item.count}
            </AppText>
            <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.barFill,
                  {
                    height: barHeight,
                    backgroundColor: barColor,
                  },
                ]}
              />
            </View>
            <AppText
              variant="caption"
              color={item.isToday ? 'primary' : 'textMuted'}
              style={item.isToday ? styles.todayLabel : undefined}
            >
              {item.weekdayLabel}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  barTrack: {
    width: '100%',
    maxWidth: 28,
    height: MAX_BAR_HEIGHT,
    borderRadius: radius.pill,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: radius.pill,
  },
  todayLabel: {
    fontWeight: '700',
  },
});
