import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Share, StyleSheet, Switch, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { type SegmentOption, SegmentedControl } from '@/components/SegmentedControl';
import { useDatabase } from '@/db/DatabaseProvider';
import { exportAllUserData, resetAllUserData } from '@/db/dataManagementRepository';
import { formatMoney, getCountryName, getCurrencyLabel } from '@/domain/locale';
import { QUIT_MODE_LABELS, formatDisplayDate } from '@/domain/profile';
import { QUIET_HOURS_PRESETS } from '@/domain/reminders';
import { REMINDER_TIME_PRESETS, type ThemePreference } from '@/domain/settings';
import { useLogs } from '@/providers/LogsProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useSettings } from '@/providers/SettingsProvider';
import { useTimers } from '@/providers/TimersProvider';
import { cancelAllReminders, syncDailyReminder } from '@/services/notifications';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const THEME_OPTIONS: readonly SegmentOption<ThemePreference>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function Row({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.row, { borderTopColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <AppText>{label}</AppText>
      <AppText color="textMuted" tabular>
        {value}
      </AppText>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db, schemaVersion } = useDatabase();
  const { settings, updateSetting } = useSettings();
  const { profile, clearProfileState } = useProfile();
  const { clearLogsState } = useLogs();
  const { clearTimersState } = useTimers();

  const [savingTheme, setSavingTheme] = useState(false);
  const [updatingReminder, setUpdatingReminder] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetting, setResetting] = useState(false);

  const remindersEnabled = settings.remindersEnabled === 'true';
  const milestoneAlertsEnabled = settings.milestoneAlertsEnabled === 'true';

  async function changeTheme(value: ThemePreference) {
    setSavingTheme(true);
    try {
      await updateSetting('themePreference', value);
    } catch (error) {
      console.error('[SmokeFree] Failed to save theme', error);
      Alert.alert('Could not save', 'Your theme choice was not saved. Please try again.');
    } finally {
      setSavingTheme(false);
    }
  }

  async function toggleReminders(nextEnabled: boolean) {
    setUpdatingReminder(true);
    try {
      const result = await syncDailyReminder(nextEnabled, settings.reminderTime, {
        quietHoursStart: settings.quietHoursStart,
        quietHoursEnd: settings.quietHoursEnd,
      });
      if (nextEnabled && !result.scheduled) {
        Alert.alert(
          result.reason === 'quiet_hours' ? 'Inside quiet hours' : 'Notifications disabled',
          result.reason === 'quiet_hours'
            ? `Your chosen time (${settings.reminderTime}) is inside quiet hours (${settings.quietHoursStart}–${settings.quietHoursEnd}). Choose a daytime reminder time.`
            : result.reason === 'permission_denied'
              ? 'Please enable notifications for SmokeFree in your device settings to receive daily check-in reminders.'
              : 'Daily reminders are not supported on this platform.'
        );
        await updateSetting('remindersEnabled', 'false');
        return;
      }
      await updateSetting('remindersEnabled', nextEnabled ? 'true' : 'false');
    } catch (error) {
      console.error('[SmokeFree] Failed to update reminder setting', error);
      Alert.alert('Could not update reminder', 'Please try again.');
    } finally {
      setUpdatingReminder(false);
    }
  }

  async function selectReminderTime(time: string) {
    setUpdatingReminder(true);
    try {
      await updateSetting('reminderTime', time);
      if (remindersEnabled) {
        const res = await syncDailyReminder(true, time, {
          quietHoursStart: settings.quietHoursStart,
          quietHoursEnd: settings.quietHoursEnd,
        });
        if (!res.scheduled && res.reason === 'quiet_hours') {
          Alert.alert(
            'Inside quiet hours',
            `${time} falls within your quiet hours (${settings.quietHoursStart}–${settings.quietHoursEnd}).`
          );
        }
      }
    } catch (error) {
      console.error('[SmokeFree] Failed to update reminder time', error);
      Alert.alert('Could not update time', 'Please try again.');
    } finally {
      setUpdatingReminder(false);
    }
  }

  async function selectQuietHours(start: string, end: string) {
    setUpdatingReminder(true);
    try {
      await updateSetting('quietHoursStart', start);
      await updateSetting('quietHoursEnd', end);
      if (remindersEnabled) {
        await syncDailyReminder(true, settings.reminderTime, {
          quietHoursStart: start,
          quietHoursEnd: end,
        });
      }
    } catch (error) {
      console.error('[SmokeFree] Failed to update quiet hours', error);
    } finally {
      setUpdatingReminder(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const payload = await exportAllUserData(db);
      await Share.share({
        title: 'SmokeFree Data Export',
        message: JSON.stringify(payload, null, 2),
      });
    } catch (error) {
      console.error('[SmokeFree] Failed to export data', error);
      Alert.alert('Export failed', 'Your data could not be exported right now.');
    } finally {
      setExporting(false);
    }
  }

  function confirmReset() {
    Alert.alert(
      'Reset all local data?',
      'This will permanently remove your profile, logs, savings goals, reasons, and achievements from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset everything',
          style: 'destructive',
          onPress: async () => {
            setResetting(true);
            try {
              await cancelAllReminders().catch(() => {});
              await resetAllUserData(db);
              clearLogsState();
              clearTimersState();
              clearProfileState();
            } catch (error) {
              console.error('[SmokeFree] Failed to reset data', error);
              Alert.alert('Reset failed', 'Please try again.');
            } finally {
              setResetting(false);
            }
          },
        },
      ]
    );
  }

  return (
    <Screen>
      {profile ? (
        <>
          <HeroCard>
            <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
              {QUIT_MODE_LABELS[profile.quitMode].toUpperCase()}
            </AppText>
            <AppText variant="title" color="heroText">
              {profile.displayName}
            </AppText>
            <AppText color="heroTextMuted">
              {profile.quitMode === 'reduce'
                ? `Target quit date: ${formatDisplayDate(profile.quitDate)}`
                : `Smoke-free since ${formatDisplayDate(profile.quitDate)}`}
            </AppText>
          </HeroCard>

          <Card>
            <AppText variant="heading">Your Plan</AppText>
            <Row label="Approach" value={QUIT_MODE_LABELS[profile.quitMode]} />
            <Row label="Baseline" value={`${profile.baselineCigsPerDay} / day`} />
            {profile.quitMode === 'reduce' ? (
              <Row label="Daily allowance" value={`${profile.dailyTargetCigs} / day`} />
            ) : null}
            <Row
              label="Pack cost"
              value={`${formatMoney(profile.packPriceKobo, settings.currency)} (${profile.cigsPerPack} cigs)`}
            />
            <View style={styles.buttonSpacer}>
              <Button
                label="Edit profile"
                variant="secondary"
                icon="create-outline"
                onPress={() => router.push('/edit-profile')}
              />
            </View>
          </Card>
        </>
      ) : null}

      {/* Local Daily Reminders */}
      <Card>
        <View style={styles.switchRow}>
          <View style={styles.flex}>
            <AppText variant="heading">Daily check-in reminder</AppText>
            <AppText variant="caption" color="textMuted">
              A gentle offline local notification at your chosen time.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Enable daily check-in reminder"
            value={remindersEnabled}
            onValueChange={toggleReminders}
            disabled={updatingReminder}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>

        <View style={styles.chipRow}>
          {REMINDER_TIME_PRESETS.map((time) => (
            <Chip
              key={time}
              label={time}
              selected={settings.reminderTime === time}
              onPress={() => selectReminderTime(time)}
            />
          ))}
        </View>

        <AppText variant="label" style={styles.subLabel}>
          Quiet hours (no notifications sent)
        </AppText>
        <View style={styles.chipRow}>
          {QUIET_HOURS_PRESETS.map((preset) => (
            <Chip
              key={preset.label}
              label={preset.label}
              selected={
                settings.quietHoursStart === preset.start && settings.quietHoursEnd === preset.end
              }
              onPress={() => selectQuietHours(preset.start, preset.end)}
            />
          ))}
        </View>

        <View style={[styles.switchRow, styles.rowTopBorder, { borderTopColor: colors.border }]}>
          <View style={styles.flex}>
            <AppText variant="label">Milestone reminders</AppText>
            <AppText variant="caption" color="textMuted">
              Include approaching milestone notes in your daily check-in reminder.
            </AppText>
          </View>
          <Switch
            accessibilityLabel="Enable milestone reminders"
            value={milestoneAlertsEnabled}
            onValueChange={(v) => updateSetting('milestoneAlertsEnabled', v ? 'true' : 'false')}
            disabled={updatingReminder}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
          />
        </View>
      </Card>

      {/* Appearance */}
      <Card>
        <AppText variant="heading">Appearance</AppText>
        <AppText color="textMuted">Choose a theme, or follow your phone&apos;s setting.</AppText>
        <SegmentedControl
          accessibilityLabel="Theme"
          options={THEME_OPTIONS}
          value={settings.themePreference}
          onChange={changeTheme}
          disabled={savingTheme}
        />
      </Card>

      {/* Professional Support & NRT */}
      <Card variant="tinted">
        <AppText variant="heading" color="onPrimarySoft">
          Support &amp; NRT guidance
        </AppText>
        <AppText variant="caption" color="onPrimarySoft">
          Read evidence-informed information on professional cessation support and Nicotine
          Replacement Therapy (NRT).
        </AppText>
        <Button
          label="View support resources"
          variant="secondary"
          icon="medical-outline"
          onPress={() => router.push('/cessation-support')}
        />
      </Card>

      {/* Region & Currency */}
      <Card>
        <AppText variant="heading">Region &amp; Currency</AppText>
        <Row label="Country" value={getCountryName(settings.country)} />
        <Row label="Currency" value={getCurrencyLabel(settings.currency)} />
      </Card>

      {/* Data Management & Privacy */}
      <Card>
        <AppText variant="heading">Data &amp; Privacy</AppText>
        <Row label="Data storage" value="On this device only" />
        <Row label="App version" value={Constants.expoConfig?.version ?? 'Unknown'} />
        <Row label="Database version" value={String(schemaVersion)} />

        <View style={styles.buttonStack}>
          <Button
            label="Export my data (JSON)"
            variant="secondary"
            icon="share-outline"
            onPress={handleExport}
            loading={exporting}
          />
          <Button
            label="Reset all local data"
            variant="ghost"
            icon="trash-outline"
            onPress={confirmReset}
            loading={resetting}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  eyebrow: {
    letterSpacing: 1.1,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  buttonSpacer: {
    paddingTop: spacing.xs,
  },
  buttonStack: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  subLabel: {
    paddingTop: spacing.xs,
  },
  rowTopBorder: {
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
