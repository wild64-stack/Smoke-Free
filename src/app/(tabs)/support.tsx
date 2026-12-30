import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { HeroCard } from '@/components/HeroCard';
import { Screen } from '@/components/Screen';
import { SectionHeader } from '@/components/SectionHeader';
import { TextField } from '@/components/TextField';
import { useDatabase } from '@/db/DatabaseProvider';
import { getActiveCravingSession } from '@/db/cravingSessionRepository';
import {
  QuitReasonValidationError,
  createQuitReason,
  deleteQuitReason,
  listQuitReasons,
} from '@/db/reasonsRepository';
import {
  type ActiveCravingSession,
  type QuitReason,
  computeSessionRemainingSeconds,
  formatCountdown,
  validateQuitReason,
} from '@/domain/cravingSos';
import { INTENSITY_LABELS, formatLogTimestamp } from '@/domain/logs';
import { useLogs } from '@/providers/LogsProvider';
import { MIN_TOUCH_TARGET, iconSize, radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function SupportScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { db } = useDatabase();
  const { cravingLogs } = useLogs();

  const [reasons, setReasons] = useState<QuitReason[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveCravingSession | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [addingReason, setAddingReason] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([listQuitReasons(db), getActiveCravingSession(db)])
        .then(([reasonRows, session]) => {
          if (active) {
            setReasons(reasonRows);
            setActiveSession(session);
          }
        })
        .catch((error) => console.error('[SmokeFree] Failed to load support data', error));
      return () => {
        active = false;
      };
    }, [db])
  );

  async function handleAddReason() {
    const check = validateQuitReason(reasonText);
    if (!check.valid) {
      setReasonError(check.error);
      return;
    }
    setAddingReason(true);
    setReasonError(undefined);
    try {
      const created = await createQuitReason(db, check.reason);
      setReasons((prev) => [created, ...prev]);
      setReasonText('');
    } catch (error) {
      if (error instanceof QuitReasonValidationError) {
        setReasonError(error.message);
      } else {
        console.error('[SmokeFree] Failed to add quit reason', error);
        Alert.alert('Could not save reason', 'Please try again.');
      }
    } finally {
      setAddingReason(false);
    }
  }

  function confirmDeleteReason(item: QuitReason) {
    Alert.alert('Remove reason?', `"${item.reason}"`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteQuitReason(db, item.id);
            setReasons((prev) => prev.filter((r) => r.id !== item.id));
          } catch (error) {
            console.error('[SmokeFree] Failed to delete quit reason', error);
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <HeroCard>
        <AppText variant="caption" color="heroAccent" style={styles.eyebrow}>
          {activeSession ? 'ACTIVE CRAVING TIMER' : 'CRAVING SANCTUARY'}
        </AppText>
        <AppText variant="heading" color="heroText">
          {activeSession
            ? `Timer in progress · ${formatCountdown(computeSessionRemainingSeconds(activeSession))}`
            : 'Need calm support right now?'}
        </AppText>
        <AppText color="heroTextMuted">
          {activeSession
            ? `Coping tool: ${activeSession.copingStrategy}. Resume to finish or confirm your outcome.`
            : 'Choose a resistance timer (5–60 min), a coping tool, and ride out the urge at your pace.'}
        </AppText>
        <Button
          label={activeSession ? 'Resume active craving timer' : "I'm Having a Craving"}
          variant="sos"
          icon="leaf-outline"
          onPress={() => router.push('/craving-sos')}
        />
      </HeroCard>

      <Button
        label="Quick log a past craving"
        variant="secondary"
        icon="add-circle-outline"
        onPress={() => router.push('/log-craving')}
      />

      {/* Personal Reasons to Quit */}
      <Card>
        <AppText variant="heading">My reasons to quit</AppText>
        <AppText variant="caption" color="textMuted">
          Shown inside Craving SOS to ground you when an urge feels strong.
        </AppText>

        <TextField
          label="Add a personal reason"
          placeholder="e.g. More energy for my family, saving for my future"
          value={reasonText}
          onChangeText={(text) => {
            setReasonText(text);
            if (reasonError) setReasonError(undefined);
          }}
          maxLength={120}
          error={reasonError}
        />

        <Button
          label="Save reason"
          variant="secondary"
          onPress={handleAddReason}
          loading={addingReason}
        />

        {reasons.length > 0 ? (
          <View style={styles.reasonList}>
            {reasons.map((item) => (
              <View
                key={item.id}
                style={[styles.reasonRow, { borderTopColor: colors.border }]}
              >
                <AppText style={styles.flex}>{item.reason}</AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove reason: ${item.reason}`}
                  onPress={() => confirmDeleteReason(item)}
                  style={styles.iconBtn}
                >
                  <Ionicons
                    name="trash-outline"
                    size={iconSize.sm}
                    color={colors.textSubtle}
                    accessible={false}
                  />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      {/* Craving History */}
      {cravingLogs.length === 0 ? (
        <EmptyState
          icon="leaf-outline"
          title="Your craving support history"
          message="Your completed Craving SOS sessions and logged cravings will appear here."
          tone="lavender"
        />
      ) : (
        <View style={styles.list}>
          <SectionHeader
            title="Craving history"
            subtitle="Tap any entry to update or remove it."
          />
          {cravingLogs.slice(0, 20).map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityLabel={`Edit craving from ${formatLogTimestamp(entry.loggedAt)}`}
              onPress={() =>
                router.push({ pathname: '/log-craving', params: { id: String(entry.id) } })
              }
              style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
            >
              <Card>
                <View style={styles.row}>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: entry.resisted ? colors.primarySoft : colors.coralSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={entry.resisted ? 'checkmark' : 'pulse-outline'}
                      size={iconSize.sm}
                      color={entry.resisted ? colors.onPrimarySoft : colors.onCoralSoft}
                      accessible={false}
                    />
                  </View>

                  <View style={styles.rowBody}>
                    <AppText variant="label">
                      {entry.resisted ? 'Rode it out' : 'Smoked'} ·{' '}
                      {INTENSITY_LABELS[entry.intensity] ?? `Level ${entry.intensity}`} (
                      {entry.intensity}/5)
                    </AppText>
                    <AppText variant="caption" color="textMuted" tabular>
                      {formatLogTimestamp(entry.loggedAt)}
                      {entry.trigger ? ` · ${entry.trigger}` : ''}
                      {entry.copingStrategy ? ` · ${entry.copingStrategy}` : ''}
                      {entry.durationSeconds > 0
                        ? ` · ${formatCountdown(entry.durationSeconds)}`
                        : ''}
                    </AppText>
                    {entry.note ? (
                      <AppText variant="caption" color="textMuted" numberOfLines={2}>
                        {entry.note}
                      </AppText>
                    ) : null}
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={iconSize.sm}
                    color={colors.textSubtle}
                    accessible={false}
                  />
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      <Card variant="tinted">
        <AppText variant="heading" color="onPrimarySoft">
          Professional support &amp; NRT info
        </AppText>
        <AppText variant="caption" color="onPrimarySoft">
          Learn about healthcare support in Nigeria and general Nicotine Replacement Therapy
          information.
        </AppText>
        <Button
          label="Open support guide"
          variant="secondary"
          icon="medical-outline"
          onPress={() => router.push('/cessation-support')}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  eyebrow: { letterSpacing: 1.1 },
  list: { gap: spacing.sm },
  reasonList: {
    paddingTop: spacing.xs,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  iconBtn: {
    minWidth: MIN_TOUCH_TARGET - 8,
    minHeight: MIN_TOUCH_TARGET - 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pill: {
    width: 40,
    height: 40,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
});
