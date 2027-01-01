import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { CalibrationMicButton } from '@/features/calibration/components/calibration-mic-button';
import {
  CalibrationProgressRow,
  type CalibrationProgressTone,
} from '@/features/calibration/components/calibration-progress-row';
import {
  CALIBRATION_GATE_MS,
  CALIBRATION_HOLD_MS,
  type CalibrationErrorKind,
  type VoiceCalibrationState,
} from '@/features/calibration/hooks/use-voice-calibration';
import { useTheme } from '@/hooks/use-theme';

const ERROR_TITLES: Record<CalibrationErrorKind, string> = {
  permission: 'Microphone access needed',
  no_voice: 'Steady voice not confirmed',
  interrupted: 'Steady voice not confirmed',
  metering: 'Recording unavailable',
  recording: 'Recording unavailable',
  upload: 'Couldn’t save calibration',
};

type CalibrationCaptureCardProps = VoiceCalibrationState & {
  onStart: () => void;
  onCancel: () => void;
  onOpenSettings: () => void;
};

export function CalibrationCaptureCard({
  phase,
  soundPresenceMs,
  sustainedMs,
  error,
  onStart,
  onCancel,
  onOpenSettings,
}: CalibrationCaptureCardProps) {
  const theme = useTheme();
  const isActive =
    phase === 'requesting_permission' || phase === 'listening' || phase === 'calibrating';
  const isSaving = phase === 'saving';
  const isSuccess = phase === 'success';
  const isError = phase === 'error';
  const holdCompleted = isSuccess || isSaving || (isError && error?.kind === 'upload');

  const title =
    phase === 'idle'
      ? 'Ready when you are'
      : phase === 'requesting_permission'
        ? 'Requesting microphone access'
        : phase === 'listening'
          ? 'Listening for your voice'
          : phase === 'calibrating'
            ? 'Keep holding ‘ah’'
            : isSaving
              ? 'Saving calibration'
              : isSuccess
                ? 'Calibration saved'
                : ERROR_TITLES[error?.kind ?? 'recording'];

  const hint =
    phase === 'idle'
      ? 'Tap Start recording, then hold ‘ah’ steadily.'
      : phase === 'requesting_permission'
        ? 'Allow microphone access when prompted.'
        : phase === 'listening'
          ? soundPresenceMs > 0
            ? 'Hearing you — keep holding steadily.'
            : 'Start a steady ‘ahhhhhhhh’ and keep it going.'
          : phase === 'calibrating'
            ? 'Sound check passed. Keep holding until 5.0 seconds is reached.'
            : isSaving
              ? 'Uploading your steady ‘ah’ sample to measure your comfortable pitch.'
              : 'Your voice calibration is saved for this account. Recording-based therapy and sentence creation are now available.';

  const announcement =
    phase === 'requesting_permission'
      ? 'Requesting microphone permission.'
      : phase === 'listening'
        ? 'Listening for your voice. Start a steady ah and keep holding.'
        : phase === 'calibrating'
          ? 'Sound check passed. Keep holding ah until five seconds is reached.'
          : isSaving
            ? 'Saving calibration.'
            : isSuccess
              ? 'Calibration saved. Your voice calibration is ready.'
              : isError && error
                ? `${title}. ${error.message}`
                : '';

  useEffect(() => {
    // iOS lacks accessibilityLiveRegion, so announce phase changes explicitly there.
    if (Platform.OS !== 'ios' || !announcement) return;
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  const gateTone: CalibrationProgressTone =
    holdCompleted || phase === 'calibrating'
      ? 'passed'
      : isError
        ? 'failed'
        : phase === 'listening' && soundPresenceMs > 0
          ? 'active'
          : 'waiting';

  const holdTone: CalibrationProgressTone = holdCompleted
    ? 'passed'
    : isError
      ? 'failed'
      : (phase === 'listening' || phase === 'calibrating') && sustainedMs > 0
        ? 'active'
        : 'waiting';

  const gateProgressMs =
    holdCompleted || phase === 'calibrating'
      ? CALIBRATION_GATE_MS
      : isError
        ? 0
        : soundPresenceMs;
  const holdProgressMs = holdCompleted ? CALIBRATION_HOLD_MS : isError ? 0 : sustainedMs;
  const ringProgress = isSuccess || isSaving
    ? 1
    : isError
      ? 0
      : Math.min(1, sustainedMs / CALIBRATION_HOLD_MS);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <CalibrationMicButton phase={phase} progress={ringProgress} onPress={onStart} />

      <View style={styles.statusBlock} accessibilityLiveRegion="polite">
        <Text
          accessibilityRole={isError ? 'alert' : undefined}
          style={[styles.statusTitle, { color: theme.text }]}
        >
          {title}
        </Text>

        {isError && error ? (
          <View style={styles.errorRow}>
            <AppIcon
              name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
              size={20}
              color={theme.coral}
            />
            <Text style={[styles.errorText, { color: theme.text }]}>{error.message}</Text>
          </View>
        ) : (
          <Text style={[styles.statusHint, { color: theme.textSecondary }]}>{hint}</Text>
        )}
      </View>

      <View style={styles.progressGroup}>
        <CalibrationProgressRow
          title="Sound check"
          requirement="1.2 s continuous sound"
          progressMs={gateProgressMs}
          targetMs={CALIBRATION_GATE_MS}
          tone={gateTone}
        />
        <CalibrationProgressRow
          title="Sustained hold"
          requirement="5.0 s steady ‘ah’"
          progressMs={holdProgressMs}
          targetMs={CALIBRATION_HOLD_MS}
          tone={holdTone}
        />
      </View>

      {isActive ? (
        <AppButton
          label="Cancel"
          variant="secondary"
          accessibilityLabel="Cancel recording"
          onPress={onCancel}
        />
      ) : null}

      {isSuccess ? (
        <AppButton
          label="Record again"
          variant="secondary"
          accessibilityLabel="Start recording again"
          onPress={onStart}
        />
      ) : null}

      {isError && error?.canOpenSettings ? (
        <AppButton
          label="Open settings"
          variant="secondary"
          accessibilityLabel="Open device settings for microphone access"
          onPress={onOpenSettings}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    alignItems: 'stretch',
    gap: 20,
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderRadius: 22,
    borderWidth: 1,
  },
  statusBlock: {
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  statusTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusHint: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    width: '100%',
  },
  errorText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
  },
  progressGroup: {
    width: '100%',
    gap: 14,
  },
});
