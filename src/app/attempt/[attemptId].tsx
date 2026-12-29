import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { overrideAttempt } from '@/api/attempts';
import type { AttemptResult } from '@/api/types';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { AppIcon, type AppIconName } from '@/components/ui/icon';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { attemptPhaseTitle } from '@/features/attempts/attempt-phase';
import { AccuracyBreakdown } from '@/features/attempts/components/accuracy-breakdown';
import {
  AttemptPollTimeoutError,
  waitForAttempt,
} from '@/features/attempts/poll-attempt';
import { useTheme } from '@/hooks/use-theme';
import { getAttemptFailureMessage, getUserFacingError } from '@/utils/errors';
import { formatDateTime } from '@/utils/time';

type LoadState = 'loading' | 'ready' | 'error';
type PillTone = 'primary' | 'sage' | 'coral';

function toneColors(
  tone: PillTone,
  theme: ReturnType<typeof useTheme>
): { background: string; foreground: string; border: string } {
  if (tone === 'sage') {
    return {
      background: theme.sageSoft,
      foreground: theme.sage,
      border: theme.sage,
    };
  }
  if (tone === 'coral') {
    return {
      background: theme.coralSoft,
      foreground: theme.coral,
      border: theme.coral,
    };
  }
  return {
    background: theme.primarySoft,
    foreground: theme.primary,
    border: theme.primary,
  };
}

function evaluationStatusMeta(
  status: AttemptResult['evaluation_status']
): { label: string; tone: PillTone; icon: AppIconName } {
  if (status === 'completed') {
    return {
      label: 'Evaluation complete',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  if (status === 'failed') {
    return {
      label: 'Scoring failed',
      tone: 'coral',
      icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
    };
  }
  if (status === 'processing') {
    return {
      label: 'Scoring in progress',
      tone: 'primary',
      icon: { ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' },
    };
  }
  return {
    label: 'Evaluation pending',
    tone: 'primary',
    icon: { ios: 'clock', android: 'schedule', web: 'schedule' },
  };
}

function outcomeMeta(
  attempt: AttemptResult
): { label: string; tone: PillTone; icon: AppIconName } | null {
  if (attempt.overridden) {
    return {
      label: 'Passed by override',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  if (attempt.evaluation_status !== 'completed') return null;
  if (attempt.passed) {
    return {
      label: 'Passed',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  return {
    label: 'Not passed',
    tone: 'coral',
    icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  };
}

function StatusPill({
  label,
  tone,
  icon,
}: {
  label: string;
  tone: PillTone;
  icon: AppIconName;
}) {
  const theme = useTheme();
  const colors = toneColors(tone, theme);

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <AppIcon name={icon} size={15} color={colors.foreground} />
      <Text style={{ color: theme.text, fontSize: 13, fontWeight: '800' }}>
        {label}
      </Text>
    </View>
  );
}

function StatusPanel({
  tone,
  icon,
  title,
  children,
}: {
  tone: PillTone;
  icon: AppIconName;
  title: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const colors = toneColors(tone, theme);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.panelHeader}>
        <AppIcon name={icon} size={24} color={colors.foreground} />
        <Text
          style={{
            color: theme.text,
            fontSize: 17,
            lineHeight: 23,
            fontWeight: '800',
            flex: 1,
          }}
        >
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

export default function AttemptDetailScreen() {
  const theme = useTheme();
  const { attemptId } = useLocalSearchParams<{ attemptId?: string }>();

  const [attempt, setAttempt] = useState<AttemptResult | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [confirmingOverride, setConfirmingOverride] = useState(false);
  const [overriding, setOverriding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const id = attemptId;
    if (!id) return;

    let cancelled = false;
    let receivedAttempt = false;
    let stopForOverridden = false;

    async function load(attemptIdToLoad: string) {
      try {
        const finalAttempt = await waitForAttempt(attemptIdToLoad, {
          onStatus: (current) => {
            receivedAttempt = true;
            if (cancelled) return;
            setAttempt(current);
            setLoadState('ready');
            setLoadError(null);
            if (
              current.overridden &&
              current.evaluation_status !== 'completed' &&
              current.evaluation_status !== 'failed'
            ) {
              stopForOverridden = true;
            }
          },
          shouldStop: () => cancelled || stopForOverridden,
        });
        if (cancelled) return;
        receivedAttempt = true;
        setAttempt(finalAttempt);
        setLoadState('ready');
        setLoadError(null);
        setPollError(null);
      } catch (error) {
        if (cancelled || stopForOverridden) return;
        if (receivedAttempt) {
          setPollError(
            error instanceof AttemptPollTimeoutError
              ? 'Scoring is taking longer than expected.'
              : getUserFacingError(error, 'Could not refresh the scoring status.')
          );
          setLoadState('ready');
        } else {
          setLoadState('error');
          setLoadError(getUserFacingError(error, 'Could not load this attempt.'));
        }
      }
    }

    void load(id);

    return () => {
      cancelled = true;
    };
  }, [attemptId, reloadKey]);

  function handleReload() {
    if (overriding) return;
    setAttempt(null);
    setLoadState('loading');
    setLoadError(null);
    setPollError(null);
    setActionError(null);
    setConfirmingOverride(false);
    setReloadKey((value) => value + 1);
  }

  async function handleConfirmOverride() {
    if (!attempt || overriding) return;
    setOverriding(true);
    setActionError(null);

    try {
      const updated = await overrideAttempt(attempt.id);
      setAttempt(updated);
      setPollError(null);
      setConfirmingOverride(false);
    } catch (error) {
      setActionError(
        getUserFacingError(error, 'Could not override this attempt. Please try again.')
      );
    } finally {
      setOverriding(false);
    }
  }

  if (!attemptId) {
    return (
      <Screen edges={['left', 'right']}>
        <ScreenHeader title="Accuracy feedback" />
        <PlaceholderCard
          icon={{
            ios: 'chart.bar.doc.horizontal',
            android: 'assessment',
            web: 'assessment',
          }}
          title="No attempt selected"
          body="Choose an attempt from your therapy results or history to see its accuracy feedback."
        />
      </Screen>
    );
  }

  if (
    loadState === 'loading' ||
    (loadState === 'ready' && (!attempt || attempt.id !== attemptId))
  ) {
    return (
      <Screen edges={['left', 'right']}>
        <ScreenHeader title="Accuracy feedback" />
        <View style={styles.centerBlock} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.textSecondary, fontSize: 15 }}>
            Loading attempt…
          </Text>
        </View>
      </Screen>
    );
  }

  if (loadState === 'error' || !attempt) {
    return (
      <Screen edges={['left', 'right']}>
        <ScreenHeader title="Accuracy feedback" />
        <PlaceholderCard
          icon={{
            ios: 'exclamationmark.triangle',
            android: 'warning',
            web: 'warning',
          }}
          title="Couldn't load this attempt"
          body={loadError ?? 'This attempt could not be loaded.'}
        >
          <AppButton label="Try again" variant="secondary" onPress={handleReload} />
        </PlaceholderCard>
      </Screen>
    );
  }

  const isTerminal =
    attempt.evaluation_status === 'completed' ||
    attempt.evaluation_status === 'failed';
  const isStuck = !isTerminal && Boolean(pollError);
  const canOverride =
    !attempt.overridden &&
    (attempt.evaluation_status === 'failed' ||
      (attempt.evaluation_status === 'completed' && !attempt.passed) ||
      isStuck);

  const statusMeta = evaluationStatusMeta(attempt.evaluation_status);
  const outcome = outcomeMeta(attempt);
  const createdAt = formatDateTime(attempt.created_at);

  return (
    <Screen edges={['left', 'right']}>
      <ScreenHeader
        title="Accuracy feedback"
        subtitle="Results for one recorded therapy attempt."
      />

      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}
      >
        <Text
          style={{
            color: theme.primary,
            fontSize: 12,
            fontWeight: '800',
            letterSpacing: 1.1,
            textTransform: 'uppercase',
          }}
        >
          Recorded attempt
        </Text>
        <Text
          style={{
            color: theme.text,
            fontSize: 20,
            lineHeight: 27,
            fontWeight: '700',
          }}
        >
          {attemptPhaseTitle(attempt.phase_number)}
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
          Evaluation phase {attempt.phase_number} · Attempt {attempt.attempt_number}
        </Text>

        {createdAt ? (
          <View style={styles.dateRow}>
            <AppIcon
              name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
              size={15}
              color={theme.textSecondary}
            />
            <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
              {createdAt}
            </Text>
          </View>
        ) : null}

        <View style={styles.badgeRow}>
          <StatusPill
            label={statusMeta.label}
            tone={statusMeta.tone}
            icon={statusMeta.icon}
          />
          {outcome ? (
            <StatusPill
              label={outcome.label}
              tone={outcome.tone}
              icon={outcome.icon}
            />
          ) : null}
        </View>
      </View>

      {attempt.evaluation_status === 'completed' ? (
        <AccuracyBreakdown attempt={attempt} />
      ) : null}

      {attempt.evaluation_status === 'failed' ? (
        <StatusPanel tone="coral" icon={statusMeta.icon} title="Scoring failed">
          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            {getAttemptFailureMessage(attempt)}
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
            No accuracy scores are available for this attempt because scoring did
            not complete.
          </Text>
          {attempt.overridden ? (
            <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
              This attempt was marked as passed by override. Its evaluation result
              and scores were not changed.
            </Text>
          ) : null}
        </StatusPanel>
      ) : null}

      {!isTerminal && attempt.overridden ? (
        <StatusPanel tone="sage" icon={statusMeta.icon} title="Marked as passed by override">
          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            Scoring had not finished when this attempt was overridden. Accuracy
            scores may stay unavailable.
          </Text>
          <AppButton
            label="Check scoring status"
            variant="secondary"
            onPress={handleReload}
          />
        </StatusPanel>
      ) : null}

      {!isTerminal && !attempt.overridden && isStuck ? (
        <StatusPanel tone="coral" icon={statusMeta.icon} title="Still waiting for scoring">
          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            {pollError}
          </Text>
          <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
            You can check again or skip scoring and mark this attempt as passed.
          </Text>
          <View style={{ gap: 10 }}>
            <AppButton
              label="Check again"
              variant="secondary"
              onPress={handleReload}
            />
          </View>
        </StatusPanel>
      ) : null}

      {!isTerminal && !attempt.overridden && !isStuck ? (
        <StatusPanel tone="primary" icon={statusMeta.icon} title={statusMeta.label}>
          <View style={styles.loadingRow}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text
              style={{
                color: theme.textSecondary,
                fontSize: 14,
                lineHeight: 20,
                flex: 1,
              }}
            >
              {attempt.evaluation_status === 'processing'
                ? 'The scoring service is analyzing the recording. Accuracy scores will appear here when scoring finishes.'
                : 'The recording is queued for scoring. Accuracy scores will appear here when scoring finishes.'}
            </Text>
          </View>
        </StatusPanel>
      ) : null}

      {attempt.evaluation_status === 'completed' &&
      !attempt.passed &&
      !attempt.overridden ? (
        <StatusPanel tone="coral" icon={statusMeta.icon} title="Not passed yet">
          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            The scoring service marked this attempt as not passed. Return to
            therapy to repeat this step, or skip this attempt to move on without
            changing its scores.
          </Text>
        </StatusPanel>
      ) : null}

      {actionError ? (
        <View
          style={[
            styles.errorCard,
            { backgroundColor: theme.coralSoft, borderColor: theme.coral },
          ]}
          accessibilityLiveRegion="assertive"
        >
          <AppIcon
            name={{
              ios: 'exclamationmark.triangle.fill',
              android: 'warning',
              web: 'warning',
            }}
            size={18}
            color={theme.coral}
          />
          <Text
            style={{
              color: theme.text,
              fontSize: 14,
              lineHeight: 20,
              flex: 1,
            }}
          >
            {actionError}
          </Text>
        </View>
      ) : null}

      {canOverride ? (
        <View
          style={[
            styles.card,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          {confirmingOverride ? (
            <>
              <Text
                style={{
                  color: theme.text,
                  fontSize: 17,
                  lineHeight: 23,
                  fontWeight: '800',
                }}
              >
                Mark this attempt as passed?
              </Text>
              <Text
                style={{
                  color: theme.textSecondary,
                  fontSize: 14,
                  lineHeight: 20,
                }}
              >
                This overrides the pass result without changing or inventing
                accuracy scores. Use it only when the attempt did not pass,
                scoring failed, or scoring is stuck.
              </Text>
              <View style={{ gap: 10 }}>
                <AppButton
                  label={overriding ? 'Marking as passed…' : 'Yes, mark as passed'}
                  onPress={() => {
                    void handleConfirmOverride();
                  }}
                  disabled={overriding}
                />
                <AppButton
                  label="Cancel"
                  variant="secondary"
                  onPress={() => setConfirmingOverride(false)}
                  disabled={overriding}
                />
              </View>
            </>
          ) : (
            <>
              <Text
                style={{
                  color: theme.text,
                  fontSize: 17,
                  lineHeight: 23,
                  fontWeight: '800',
                }}
              >
                Need to move on?
              </Text>
              <Text
                style={{
                  color: theme.textSecondary,
                  fontSize: 14,
                  lineHeight: 20,
                }}
              >
                If this attempt did not pass, scoring failed, or scoring is stuck,
                you can skip it and mark it as passed. Accuracy scores are never
                invented or changed.
              </Text>
              <AppButton
                label="Skip this attempt"
                variant="secondary"
                onPress={() => setConfirmingOverride(true)}
                accessibilityLabel="Skip this attempt and mark it as passed"
              />
            </>
          )}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 40,
  },
  card: {
    gap: 12,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
});
