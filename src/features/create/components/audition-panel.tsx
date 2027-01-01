import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import type { AuditionPhase } from '@/features/create/hooks/use-phrase-audition';
import type { PhraseDraftIssue } from '@/features/create/phrase-draft';
import { useTheme } from '@/hooks/use-theme';

type AuditionPanelProps = {
  sentence: string;
  bpm: number;
  phase: AuditionPhase;
  error: string | null;
  canTest: boolean;
  isCalibrated: boolean;
  isSaving: boolean;
  draftIssue: PhraseDraftIssue | null;
  onTest: () => void;
  onStop: () => void;
};

function getLockedReason(args: {
  isCalibrated: boolean;
  isSaving: boolean;
  draftIssue: PhraseDraftIssue | null;
}): string | null {
  if (!args.isCalibrated) return 'Calibrate to test.';
  if (args.isSaving) return 'Wait for this save to finish.';
  if (args.draftIssue === 'empty') return 'Enter a sentence first.';
  if (args.draftIssue !== null) return 'Fix the sentence to test.';
  return null;
}

export function AuditionPanel({
  sentence,
  bpm,
  phase,
  error,
  canTest,
  isCalibrated,
  isSaving,
  draftIssue,
  onTest,
  onStop,
}: AuditionPanelProps) {
  const theme = useTheme();
  const trimmed = sentence.trim();
  const lockedReason = canTest
    ? null
    : getLockedReason({ isCalibrated, isSaving, draftIssue });

  const isLoading = phase === 'loading';
  const isPlaying = phase === 'playing';
  const isReady = phase === 'ready';

  const testLabel = isLoading
    ? 'Preparing…'
    : isPlaying
      ? 'Playing…'
      : isReady
        ? 'Replay'
        : 'Test Phrase';

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <AppIcon
          name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
          size={18}
          color={theme.primary}
        />
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          Test Phrase
        </Text>
      </View>

      <View
        style={[
          styles.previewBox,
          { backgroundColor: theme.background, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.previewSentence, { color: trimmed ? theme.text : theme.muted }]}>
          {trimmed || 'Your sentence will appear here.'}
        </Text>
        <Text style={[styles.previewMeta, { color: theme.textSecondary }]}>{bpm} BPM</Text>
        <View style={styles.toneRow}>
          <AppIcon
            name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
            size={14}
            color={theme.textSecondary}
          />
          <Text style={[styles.toneText, { color: theme.textSecondary }]}>
            Intoned phrase + metronome
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.statusText, { color: theme.text }]}>
            Preparing intoned phrase + metronome — up to a minute.
          </Text>
        </View>
      ) : isPlaying ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}
          accessibilityLiveRegion="polite"
        >
          <AppIcon
            name={{ ios: 'speaker.wave.2.fill', android: 'volume_up', web: 'volume_up' }}
            size={16}
            color={theme.primary}
          />
          <Text style={[styles.statusText, { color: theme.text }]}>
            Playing intoned phrase + metronome.
          </Text>
        </View>
      ) : isReady ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.sageSoft, borderColor: theme.sage },
          ]}
          accessibilityLiveRegion="polite"
        >
          <AppIcon
            name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
            size={16}
            color={theme.sage}
          />
          <Text style={[styles.statusText, { color: theme.text }]}>
            Preview complete. Replay to listen again.
          </Text>
        </View>
      ) : error ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.coralSoft, borderColor: theme.coral },
          ]}
          accessibilityLiveRegion="polite"
        >
          <AppIcon
            name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
            size={16}
            color={theme.coral}
          />
          <Text style={[styles.statusText, { color: theme.text }]}>{error}</Text>
        </View>
      ) : lockedReason ? (
        <Text
          style={[styles.lockedText, { color: theme.textSecondary }]}
          accessibilityLiveRegion="polite"
        >
          {lockedReason}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          label={testLabel}
          onPress={onTest}
          disabled={!canTest || isLoading || isPlaying}
          accessibilityLabel={
            isReady
              ? 'Replay Test Phrase audio audition'
              : 'Test Phrase audio audition'
          }
        />

        {isPlaying ? (
          <AppButton
            label="Stop"
            variant="secondary"
            onPress={onStop}
            accessibilityLabel="Stop Test Phrase audio audition"
          />
        ) : null}
      </View>

      <Text style={[styles.note, { color: theme.textSecondary }]}>
        Plays only — never records, scores, or saves audio.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  previewBox: {
    gap: 6,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  previewSentence: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  previewMeta: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  toneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  toneText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  lockedText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  actions: {
    gap: 10,
  },
  note: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
  },
});
