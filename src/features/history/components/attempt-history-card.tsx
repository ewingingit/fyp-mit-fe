import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { attemptPhaseTitle } from '@/features/attempts/attempt-phase';
import {
  attemptEvaluationMeta,
  attemptOutcomeMeta,
  attemptToneColors,
  type AttemptStatusMeta,
} from '@/features/attempts/attempt-status';
import type { AttemptHistoryRecord } from '@/features/history/history-store';
import { useTheme } from '@/hooks/use-theme';
import { getAttemptFailureMessage } from '@/utils/errors';
import { formatAccuracyScore } from '@/utils/scores';
import { formatDateTime } from '@/utils/time';

type AttemptHistoryCardProps = {
  record: AttemptHistoryRecord;
  recordingAvailable: boolean;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  onPress: () => void;
  onPressAudio: () => void;
  audioError?: string | null;
};

function StatusPill({ meta }: { meta: AttemptStatusMeta }) {
  const theme = useTheme();
  const colors = attemptToneColors(meta.tone, theme);

  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <AppIcon name={meta.icon} size={14} color={colors.foreground} />
      <Text style={{ color: theme.text, fontSize: 13, fontWeight: '800' }}>
        {meta.label}
      </Text>
    </View>
  );
}

export function AttemptHistoryCard({
  record,
  recordingAvailable,
  isPlaying,
  isLoadingAudio,
  onPress,
  onPressAudio,
  audioError,
}: AttemptHistoryCardProps) {
  const theme = useTheme();
  const { attempt } = record;
  const statusMeta = attemptEvaluationMeta(attempt.evaluation_status);
  const outcome = attemptOutcomeMeta(attempt);
  const dateLabel = formatDateTime(attempt.created_at) ?? 'Date unavailable';
  const stepLabel = attemptPhaseTitle(attempt.phase_number);
  const counterLabel =
    attempt.phase_number === 3
      ? `Trial ${attempt.attempt_number}`
      : `Attempt ${attempt.attempt_number}`;

  const metrics = [
    {
      label: 'Pronunciation accuracy',
      value: formatAccuracyScore(attempt.pronunciation_score),
    },
    {
      label: 'Prosody accuracy',
      value: formatAccuracyScore(attempt.prosody_score),
    },
  ];
  if (attempt.phase_number !== 5) {
    metrics.push({
      label: 'Pitch accuracy',
      value: formatAccuracyScore(attempt.pitch_score),
    });
  }

  const isCompleted = attempt.evaluation_status === 'completed';
  const isFailed = attempt.evaluation_status === 'failed';
  const isWaiting =
    attempt.evaluation_status === 'pending' ||
    attempt.evaluation_status === 'processing';
  const statusSummary = outcome
    ? `${statusMeta.label}, ${outcome.label}`
    : statusMeta.label;
  const scoreSummary = isCompleted
    ? ` ${metrics.map((metric) => `${metric.label} ${metric.value}`).join(', ')}.`
    : '';
  const contentLabel = `${record.phraseText}. ${stepLabel}, ${counterLabel}. ${dateLabel}. ${statusSummary}.${scoreSummary}`;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={contentLabel}
        accessibilityHint="Opens accuracy details for this attempt"
        style={({ pressed }) => [styles.main, { opacity: pressed ? 0.78 : 1 }]}
      >
        <Text
          style={{
            color: theme.primary,
            fontSize: 13,
            lineHeight: 18,
            fontWeight: '800',
            flexShrink: 1,
          }}
        >
          {stepLabel} · {counterLabel}
        </Text>

        <Text
          style={{
            color: theme.text,
            fontSize: 20,
            lineHeight: 26,
            fontWeight: '700',
            letterSpacing: -0.1,
          }}
        >
          {record.phraseText}
        </Text>

        <View style={styles.dateRow}>
          <AppIcon
            name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
            size={15}
            color={theme.textSecondary}
          />
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 13,
              lineHeight: 18,
              flexShrink: 1,
            }}
          >
            {dateLabel}
          </Text>
        </View>

        <View style={styles.pillRow}>
          <StatusPill meta={statusMeta} />
          {outcome ? <StatusPill meta={outcome} /> : null}
        </View>

        {isCompleted ? (
          <View style={styles.metrics}>
            {metrics.map((metric) => (
              <View key={metric.label} style={styles.metric}>
                <Text
                  style={{
                    color: theme.textSecondary,
                    fontSize: 13,
                    lineHeight: 18,
                  }}
                >
                  {metric.label}
                </Text>
                <Text
                  style={{
                    color: theme.text,
                    fontSize: 14,
                    lineHeight: 18,
                    fontWeight: '800',
                  }}
                >
                  {metric.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {isFailed ? (
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 13,
              lineHeight: 19,
            }}
          >
            {getAttemptFailureMessage(attempt)}
          </Text>
        ) : null}

        {isWaiting ? (
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 13,
              lineHeight: 19,
            }}
          >
            Accuracy scores will appear here when scoring finishes.
          </Text>
        ) : null}
      </Pressable>

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        {audioError ? (
          <View style={styles.errorRow} accessibilityLiveRegion="polite">
            <AppIcon
              name={{
                ios: 'exclamationmark.triangle.fill',
                android: 'warning',
                web: 'warning',
              }}
              size={15}
              color={theme.coral}
            />
            <Text
              style={{
                color: theme.coral,
                fontSize: 13,
                lineHeight: 18,
                flex: 1,
                minWidth: 0,
              }}
            >
              {audioError}
            </Text>
          </View>
        ) : null}

        <View style={styles.footerRow}>
          {recordingAvailable ? (
            <Pressable
              onPress={onPressAudio}
              disabled={isLoadingAudio}
              accessibilityRole="button"
              accessibilityLabel={
                isPlaying
                  ? `Stop recording for ${record.phraseText}`
                  : `Play recording for ${record.phraseText}`
              }
              accessibilityState={{ disabled: isLoadingAudio, busy: isLoadingAudio }}
              hitSlop={4}
              style={({ pressed }) => [
                styles.recordButton,
                {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primarySoft,
                  opacity: isLoadingAudio ? 0.7 : pressed ? 0.78 : 1,
                },
              ]}
            >
              {isLoadingAudio ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <AppIcon
                  name={{
                    ios: isPlaying ? 'stop.fill' : 'play.fill',
                    android: isPlaying ? 'stop' : 'play_arrow',
                    web: isPlaying ? 'stop' : 'play_arrow',
                  }}
                  size={18}
                  color={theme.primary}
                />
              )}
              <Text
                style={{
                  color: theme.primary,
                  fontSize: 14,
                  fontWeight: '800',
                  flexShrink: 1,
                }}
              >
                {isPlaying ? 'Stop recording' : 'Play recording'}
              </Text>
            </Pressable>
          ) : (
            <View
              style={styles.unavailable}
              accessible
              accessibilityLabel="Recording not available on this device"
            >
              <AppIcon
                name={{
                  ios: 'speaker.slash.fill',
                  android: 'volume_off',
                  web: 'volume_off',
                }}
                size={17}
                color={theme.textSecondary}
              />
              <Text
                style={{
                  color: theme.textSecondary,
                  fontSize: 13,
                  lineHeight: 18,
                  flexShrink: 1,
                  minWidth: 0,
                }}
              >
                Recording unavailable on this device
              </Text>
            </View>
          )}

          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`View accuracy details for ${record.phraseText}`}
            hitSlop={4}
            style={({ pressed }) => [
              styles.detailsButton,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Text
              style={{
                color: theme.text,
                fontSize: 14,
                fontWeight: '800',
              }}
            >
              Details
            </Text>
            <AppIcon
              name={{
                ios: 'chevron.right',
                android: 'chevron_right',
                web: 'chevron_right',
              }}
              size={16}
              color={theme.textSecondary}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  main: {
    gap: 9,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 16,
    rowGap: 6,
    marginTop: 2,
  },
  metric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  footerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  recordButton: {
    flexGrow: 1,
    flexBasis: 150,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  unavailable: {
    flexGrow: 1,
    flexBasis: 150,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  detailsButton: {
    flexShrink: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
