import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import type { Phrase } from '@/api/types';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { MagicRingTapTarget } from '@/features/therapy/components/magic-ring-tap-target';
import {
  FADED_TRIAL_COUNT,
  FADED_TRIALS,
  LISTEN_REPETITION_COUNT,
  LISTEN_REPETITION_GAP_MS,
  type ActivityStage,
  type ClinicalStep,
} from '@/features/therapy/types';
import { useTheme } from '@/hooks/use-theme';

type TherapyActivityViewProps = {
  step: ClinicalStep;
  phrase: Phrase;
  beatIndex: number;
  stage: ActivityStage;
  trialIndex: number;
  error: string | null;
  onTap: () => void;
  onRetry: () => void;
  onStartResponse?: () => void;
  onFinishResponse?: () => void;
  getBeatProgress?: () => number | null;
};

function BeatDots({ beatIndex }: { beatIndex: number }) {
  const theme = useTheme();
  const activeDot = ((beatIndex % 4) + 4) % 4;

  return (
    <View
      style={styles.beatRow}
      accessible
      accessibilityRole="text"
      accessibilityLabel={beatIndex < 0 ? 'Metronome not active' : `Beat ${activeDot + 1} of 4`}
    >
      {[0, 1, 2, 3].map((dot) => {
        const active = beatIndex >= 0 && dot === activeDot;
        return (
          <View
            key={dot}
            style={{
              width: active ? 16 : 10,
              height: active ? 16 : 10,
              borderRadius: 8,
              backgroundColor: active ? theme.primary : theme.border,
              opacity: active ? 1 : 0.8,
            }}
          />
        );
      })}
    </View>
  );
}

function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  const theme = useTheme();

  return (
    <LinearGradient
      colors={[theme.coralSoft, theme.surface]}
      style={[styles.errorCard, { borderColor: theme.coral }]}
      accessibilityLiveRegion="assertive"
    >
      <AppIcon
        name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
        size={24}
        color={theme.coral}
      />
      <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
        {message}
      </Text>
      <AppButton label="Try again" variant="secondary" onPress={onRetry} />
    </LinearGradient>
  );
}

function RecordingBadge({ label = 'Recording' }: { label?: string }) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.recordingBadge,
        { backgroundColor: theme.coralSoft, borderColor: theme.coral },
      ]}
      accessibilityRole="text"
      accessibilityLabel={label}
    >
      <View style={[styles.recordingDot, { backgroundColor: theme.coral }]} />
      <AppIcon
        name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
        size={18}
        color={theme.coral}
      />
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '800' }}>{label}</Text>
    </View>
  );
}

export function TherapyActivityView({
  step,
  phrase,
  beatIndex,
  stage,
  trialIndex,
  error,
  onTap,
  onRetry,
  onStartResponse,
  onFinishResponse,
  getBeatProgress,
}: TherapyActivityViewProps) {
  const theme = useTheme();

  if (error) {
    return <ErrorBlock message={error} onRetry={onRetry} />;
  }

  if (step === 1) {
    return (
      <View style={styles.centerBlock}>
        <LinearGradient
          colors={[theme.surface, theme.primarySoft]}
          style={[styles.listenPanel, { borderColor: theme.border }]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={`Listening to the metronome at ${phrase.bpm} beats per minute`}
        >
          <AppIcon
            name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
            size={34}
            color={theme.primary}
          />
          <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>
            Listen at {phrase.bpm} BPM
          </Text>
        </LinearGradient>
        <BeatDots beatIndex={beatIndex} />
      </View>
    );
  }

  if (step === 2) {
    return (
      <View style={styles.centerBlock}>
        <BeatDots beatIndex={beatIndex} />
        <MagicRingTapTarget
          onTap={onTap}
          getBeatProgress={getBeatProgress}
          label={`Tap pad for Tap Sync Check at ${phrase.bpm} beats per minute`}
          hint="Tap the pad on each beat."
        />
        <Text style={[styles.activityHint, { color: theme.textSecondary }]}>
          Tap each beat
        </Text>
      </View>
    );
  }

  if (step === 3) {
    if (stage === 'gap') {
      const completed = Math.min(Math.max(trialIndex, 1), LISTEN_REPETITION_COUNT - 1);
      return (
        <View style={styles.centerBlock}>
          <LinearGradient
            colors={[theme.surface, theme.primarySoft]}
            style={[styles.detailPanel, { borderColor: theme.border }]}
            accessibilityLiveRegion="polite"
          >
            <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '800' }}>
              Repetition {completed} of {LISTEN_REPETITION_COUNT} complete
            </Text>
            <Text
              style={{
                color: theme.text,
                fontSize: 20,
                lineHeight: 26,
                fontWeight: '800',
                textAlign: 'center',
              }}
            >
              Listening again in {Math.round(LISTEN_REPETITION_GAP_MS / 1000)} seconds
            </Text>
          </LinearGradient>
        </View>
      );
    }

    const repetition = Math.min(trialIndex + 1, LISTEN_REPETITION_COUNT);
    return (
      <View style={styles.centerBlock}>
        <BeatDots beatIndex={beatIndex} />
        <MagicRingTapTarget
          onTap={onTap}
          getBeatProgress={getBeatProgress}
          label={`Tap pad while listening to repetition ${repetition} of ${LISTEN_REPETITION_COUNT} at ${phrase.bpm} beats per minute`}
          hint="Tap in time with the intoned phrase."
        />
        <Text style={[styles.activityHint, { color: theme.textSecondary }]}>
          Repetition {repetition} of {LISTEN_REPETITION_COUNT} · Tap in time with the phrase
        </Text>
      </View>
    );
  }

  if (step === 4) {
    if (stage === 'interlude') {
      const completed = Math.min(Math.max(trialIndex, 1), FADED_TRIAL_COUNT - 1);
      const next = Math.min(trialIndex + 1, FADED_TRIAL_COUNT);
      const nextSchedule = FADED_TRIALS[next - 1] ?? FADED_TRIALS[FADED_TRIAL_COUNT - 1];
      const nextFrom = Math.round(nextSchedule.from * 100);
      const nextTo = Math.round(nextSchedule.to * 100);
      return (
        <View style={styles.centerBlock}>
          <LinearGradient
            colors={[theme.surface, theme.primarySoft]}
            style={[styles.detailPanel, { borderColor: theme.border }]}
            accessibilityLiveRegion="polite"
          >
            <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '800' }}>
              Repetition {completed} of {FADED_TRIAL_COUNT} complete
            </Text>
            <Text
              style={{
                color: theme.text,
                fontSize: 20,
                lineHeight: 26,
                fontWeight: '800',
                textAlign: 'center',
              }}
            >
              Up next: Repetition {next} of {FADED_TRIAL_COUNT}
            </Text>
            <Text
              style={{
                color: theme.textSecondary,
                fontSize: 15,
                lineHeight: 21,
                textAlign: 'center',
              }}
            >
              Model fades {nextFrom}% → {nextTo}%. Get ready to tap and sing.
            </Text>
          </LinearGradient>
        </View>
      );
    }

    const repetition = Math.min(Math.max(trialIndex + 1, 1), FADED_TRIAL_COUNT);
    const schedule = FADED_TRIALS[repetition - 1] ?? FADED_TRIALS[FADED_TRIAL_COUNT - 1];
    const fromPercent = Math.round(schedule.from * 100);
    const toPercent = Math.round(schedule.to * 100);
    return (
      <View style={styles.centerBlock}>
        <BeatDots beatIndex={beatIndex} />
        <LinearGradient
          colors={[theme.surface, theme.primarySoft]}
          style={[styles.repetitionPanel, { borderColor: theme.border }]}
        >
          <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '800' }}>
            Repetition {repetition} of {FADED_TRIAL_COUNT}
          </Text>
          <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>
            Model fades {fromPercent}% → {toPercent}%
          </Text>
        </LinearGradient>
        <MagicRingTapTarget
          onTap={onTap}
          getBeatProgress={getBeatProgress}
          size={196}
          label={`Tap pad for repetition ${repetition} of ${FADED_TRIAL_COUNT} while singing with model fading ${fromPercent}% to ${toPercent}%`}
          hint="Sing the phrase and tap each beat."
        />
        <RecordingBadge label="Recording · sing and tap each beat" />
      </View>
    );
  }

  if (step === 5) {
    if (stage === 'listen') {
      return (
        <View style={styles.centerBlock}>
          <LinearGradient
            colors={[theme.surface, theme.primarySoft]}
            style={[styles.listenPanel, { borderColor: theme.border }]}
            accessibilityLiveRegion="polite"
          >
            <AppIcon
              name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
              size={32}
              color={theme.primary}
            />
            <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>
              Listen to the model
            </Text>
          </LinearGradient>
        </View>
      );
    }

    if (stage === 'pause') {
      return (
        <View style={styles.centerBlock}>
          <LinearGradient
            colors={[theme.surface, theme.primarySoft]}
            style={[styles.listenPanel, { borderColor: theme.border }]}
            accessibilityLiveRegion="polite"
          >
            <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>
              Get ready…
            </Text>
            <Text style={{ color: theme.textSecondary, fontSize: 15 }}>Silent pause</Text>
          </LinearGradient>
        </View>
      );
    }

    return (
      <View style={styles.centerBlock}>
        <MagicRingTapTarget
          onTap={onTap}
          label="Tap pad while singing independently"
          hint="Sing the phrase and tap each beat."
        />
        <Text style={[styles.activityHint, { color: theme.textSecondary }]}>
          Sing and tap
        </Text>
        <RecordingBadge />
      </View>
    );
  }

  // Step 6 — Functional Test
  const isResponding = stage === 'respond';

  return (
    <View style={styles.centerBlock}>
      <LinearGradient
        colors={[theme.surface, theme.primarySoft]}
        style={[styles.detailPanel, { borderColor: theme.border }]}
        accessibilityLiveRegion="polite"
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
          Scenario
        </Text>
        <Text
          style={{
            color: theme.text,
            fontSize: 19,
            lineHeight: 26,
            fontWeight: '700',
            textAlign: 'center',
          }}
        >
          {phrase.question_prompt || 'Respond with the phrase.'}
        </Text>
        <Text
          style={{
            color: theme.textSecondary,
            fontSize: 15,
            lineHeight: 21,
            textAlign: 'center',
          }}
        >
          {isResponding
            ? 'Say or chant the phrase in your own words when ready, then finish.'
            : `Say or chant: “${phrase.text}”`}
        </Text>
      </LinearGradient>
      {isResponding ? (
        <>
          <RecordingBadge label="Recording · speak or chant the phrase" />
          <AppButton label="Finish recording" variant="secondary" onPress={() => onFinishResponse?.()} />
        </>
      ) : (
        <AppButton
          label="Start recording"
          onPress={() => onStartResponse?.()}
          accessibilityLabel="Start recording your response"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  centerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    width: '100%',
    flex: 1,
  },
  beatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    height: 18,
  },
  activityHint: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  listenPanel: {
    minWidth: 220,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 0,
    borderWidth: 1,
  },
  detailPanel: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 22,
    paddingVertical: 20,
    borderRadius: 0,
    borderWidth: 1,
  },
  repetitionPanel: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 0,
    borderWidth: 1,
  },
  recordingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  recordingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  errorCard: {
    alignItems: 'center',
    gap: 12,
    padding: 20,
    borderRadius: 0,
    borderWidth: 1,
    maxWidth: 340,
  },
});
