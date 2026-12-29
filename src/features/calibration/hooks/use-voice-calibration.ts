import { RecordingPresets, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { ApiError } from '@/api/client';
import { createCalibration } from '@/api/calibrations';
import type { VocalCalibration } from '@/api/types';
import {
  requestMicrophonePermission,
  setPlaybackAudioMode,
  startRecorder,
  stopRecorder,
} from '@/audio/recorder';
import { getUserFacingError } from '@/utils/errors';

export const CALIBRATION_GATE_MS = 1200;
export const CALIBRATION_HOLD_MS = 5000;

// Metering is dBFS; -30 is a provisional talk-level threshold, not phoneme detection.
const SOUND_THRESHOLD_DB = -30;
const MAX_CAPTURE_MS = 12_000;
const METERING_STARTUP_GRACE_MS = 1_500;
const POLL_INTERVAL_MS = 100;

const RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
  numberOfChannels: 1,
};

export type CalibrationPhase =
  | 'idle'
  | 'requesting_permission'
  | 'listening'
  | 'calibrating'
  | 'saving'
  | 'success'
  | 'error';

export type CalibrationErrorKind =
  | 'permission'
  | 'no_voice'
  | 'interrupted'
  | 'metering'
  | 'recording'
  | 'upload';

export type CalibrationError = {
  kind: CalibrationErrorKind;
  message: string;
  canOpenSettings: boolean;
};

export type VoiceCalibrationState = {
  phase: CalibrationPhase;
  soundPresenceMs: number;
  sustainedMs: number;
  error: CalibrationError | null;
};

const INITIAL_STATE: VoiceCalibrationState = {
  phase: 'idle',
  soundPresenceMs: 0,
  sustainedMs: 0,
  error: null,
};

type UseVoiceCalibrationOptions = {
  onCalibrationCreated?: (calibration: VocalCalibration) => void;
};

function getCalibrationSaveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.semanticCode) {
      case 'CALIBRATION_NOT_VOICED':
        return 'No clear voiced sound was detected. Hold a steady ‘ah’ and try again.';
      case 'CALIBRATION_UNSTABLE':
        return 'Your pitch moved too much. Hold a steadier ‘ah’ and try again.';
      case 'CALIBRATION_OUT_OF_RANGE':
        return 'That sounded outside the supported pitch range. Try a comfortable ‘ah’ and try again.';
      case 'AUDIO_TOO_SHORT':
        return 'The recording was too short. Hold ‘ah’ for at least 5 seconds and try again.';
      case 'AUDIO_TOO_LONG':
        return 'The recording was too long. Try again and release once the hold completes.';
      case 'AUDIO_TOO_LARGE':
        return 'The recording was too large. Try a shorter, steady ‘ah’.';
      case 'UNSUPPORTED_RECORDING':
        return 'That recording format was not accepted. Try recording again.';
      case 'FORBIDDEN':
        return 'Only patient accounts can save a voice calibration.';
      case 'FFMPEG_UNAVAILABLE':
        return 'Calibration processing is temporarily unavailable. Try again in a moment.';
      case 'STORAGE_UPLOAD_FAILED':
        return 'The calibration recording could not be uploaded. Please try again.';
      case 'DATABASE_INSERT_FAILED':
        return 'The calibration could not be saved. Please try again.';
      case 'SUPABASE_UNAVAILABLE':
        return 'Calibration storage is temporarily unavailable. Please try again in a moment.';
      default:
        break;
    }
  }

  return getUserFacingError(error, 'Could not save your calibration. Please try again.');
}

export function useVoiceCalibration({
  onCalibrationCreated,
}: UseVoiceCalibrationOptions = {}) {
  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const [state, setState] = useState<VoiceCalibrationState>(INITIAL_STATE);

  const phaseRef = useRef<CalibrationPhase>('idle');
  const runRef = useRef(0);
  const finishingRef = useRef(false);
  const captureStartedRef = useRef(0);
  const soundStartRef = useRef<number | null>(null);
  const gatePassedRef = useRef(false);
  const meteringSeenRef = useRef(false);

  const applyState = useCallback((next: VoiceCalibrationState) => {
    phaseRef.current = next.phase;
    setState(next);
  }, []);

  const stopCapture = useCallback(async () => {
    if (!recorder.isRecording) return;
    try {
      await stopRecorder(recorder);
    } catch {
      await setPlaybackAudioMode();
    }
  }, [recorder]);

  const finishWithError = useCallback(
    async (kind: CalibrationErrorKind, message: string) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      const runId = runRef.current;
      await stopCapture();
      if (runRef.current !== runId) return;
      applyState({
        phase: 'error',
        soundPresenceMs: 0,
        sustainedMs: 0,
        error: { kind, message, canOpenSettings: false },
      });
    },
    [applyState, stopCapture]
  );

  const finishSuccess = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const runId = runRef.current;

    let recordingUri: string | null = null;
    try {
      recordingUri = await stopRecorder(recorder);
    } catch (error) {
      await setPlaybackAudioMode();
      if (runRef.current !== runId) return;
      applyState({
        phase: 'error',
        soundPresenceMs: 0,
        sustainedMs: 0,
        error: {
          kind: 'recording',
          message: getUserFacingError(error, 'Could not finish the recording. Please try again.'),
          canOpenSettings: false,
        },
      });
      return;
    }

    if (runRef.current !== runId) return;
    if (!recordingUri) {
      applyState({
        phase: 'error',
        soundPresenceMs: 0,
        sustainedMs: 0,
        error: {
          kind: 'recording',
          message: 'The recording could not be saved. Please try again.',
          canOpenSettings: false,
        },
      });
      return;
    }

    applyState({
      phase: 'saving',
      soundPresenceMs: CALIBRATION_GATE_MS,
      sustainedMs: CALIBRATION_HOLD_MS,
      error: null,
    });

    try {
      const created = await createCalibration(recordingUri);
      if (runRef.current !== runId) return;
      onCalibrationCreated?.(created);
      applyState({
        phase: 'success',
        soundPresenceMs: CALIBRATION_GATE_MS,
        sustainedMs: CALIBRATION_HOLD_MS,
        error: null,
      });
    } catch (uploadError) {
      if (runRef.current !== runId) return;
      applyState({
        phase: 'error',
        soundPresenceMs: CALIBRATION_GATE_MS,
        sustainedMs: CALIBRATION_HOLD_MS,
        error: {
          kind: 'upload',
          message: getCalibrationSaveErrorMessage(uploadError),
          canOpenSettings: false,
        },
      });
    }
  }, [applyState, onCalibrationCreated, recorder]);

  const start = useCallback(async () => {
    const current = phaseRef.current;
    if (
      current === 'requesting_permission' ||
      current === 'listening' ||
      current === 'calibrating' ||
      current === 'saving'
    ) {
      return;
    }

    const runId = runRef.current + 1;
    runRef.current = runId;
    finishingRef.current = false;
    applyState({
      phase: 'requesting_permission',
      soundPresenceMs: 0,
      sustainedMs: 0,
      error: null,
    });

    try {
      const permission = await requestMicrophonePermission();
      if (runRef.current !== runId) return;

      if (!permission.granted) {
        const isWeb = Platform.OS === 'web';
        applyState({
          phase: 'error',
          soundPresenceMs: 0,
          sustainedMs: 0,
          error: {
            kind: 'permission',
            message: permission.canAskAgain
              ? 'Microphone access is needed to calibrate. Allow microphone access, then try again.'
              : isWeb
                ? 'Microphone access is blocked. Allow microphone access in your browser settings, then try again.'
                : 'Microphone access is turned off for this app. Enable it in device settings, then try again.',
            canOpenSettings: !permission.canAskAgain && !isWeb,
          },
        });
        return;
      }

      // Recorder starts before the sound gate so the onset and pre-roll are kept.
      await startRecorder(recorder);
      if (runRef.current !== runId) {
        await stopCapture();
        return;
      }

      soundStartRef.current = null;
      gatePassedRef.current = false;
      meteringSeenRef.current = false;
      captureStartedRef.current = Date.now();
      applyState({
        phase: 'listening',
        soundPresenceMs: 0,
        sustainedMs: 0,
        error: null,
      });
    } catch (error) {
      if (runRef.current !== runId) return;
      await stopCapture();
      applyState({
        phase: 'error',
        soundPresenceMs: 0,
        sustainedMs: 0,
        error: {
          kind: 'recording',
          message: getUserFacingError(
            error,
            'Could not start recording. Check microphone access and try again.'
          ),
          canOpenSettings: false,
        },
      });
    }
  }, [applyState, recorder, stopCapture]);

  const cancel = useCallback(async () => {
    const current = phaseRef.current;
    if (
      current !== 'requesting_permission' &&
      current !== 'listening' &&
      current !== 'calibrating'
    ) {
      return;
    }
    runRef.current += 1;
    finishingRef.current = false;
    soundStartRef.current = null;
    gatePassedRef.current = false;
    applyState(INITIAL_STATE);
    await stopCapture();
  }, [applyState, stopCapture]);

  useEffect(() => {
    if (state.phase !== 'listening' && state.phase !== 'calibrating') return;
    const runId = runRef.current;

    const tick = () => {
      if (finishingRef.current || runRef.current !== runId) return;

      const now = Date.now();
      const status = recorder.getStatus();
      const metering = status.metering;

      if (typeof metering === 'number') {
        meteringSeenRef.current = true;
      } else if (
        !meteringSeenRef.current &&
        now - captureStartedRef.current >= METERING_STARTUP_GRACE_MS
      ) {
        void finishWithError(
          'metering',
          'This device did not report microphone level. Check microphone access and try again.'
        );
        return;
      }

      const isSound = typeof metering === 'number' && metering >= SOUND_THRESHOLD_DB;

      if (isSound) {
        if (soundStartRef.current === null) soundStartRef.current = now;
        const continuousMs = now - soundStartRef.current;

        if (!gatePassedRef.current && continuousMs >= CALIBRATION_GATE_MS) {
          gatePassedRef.current = true;
          phaseRef.current = 'calibrating';
        }

        if (continuousMs >= CALIBRATION_HOLD_MS) {
          void finishSuccess();
          return;
        }

        const nextPhase: CalibrationPhase = gatePassedRef.current
          ? 'calibrating'
          : 'listening';
        const nextSoundPresenceMs = Math.min(continuousMs, CALIBRATION_GATE_MS);
        const nextSustainedMs = Math.min(continuousMs, CALIBRATION_HOLD_MS);

        setState((current) => {
          if (
            current.phase === nextPhase &&
            Math.round(current.soundPresenceMs / 50) ===
              Math.round(nextSoundPresenceMs / 50) &&
            Math.round(current.sustainedMs / 50) === Math.round(nextSustainedMs / 50)
          ) {
            return current;
          }
          return {
            ...current,
            phase: nextPhase,
            soundPresenceMs: nextSoundPresenceMs,
            sustainedMs: nextSustainedMs,
            error: null,
          };
        });
        return;
      }

      const hadPassedGate = gatePassedRef.current;
      soundStartRef.current = null;

      if (hadPassedGate) {
        void finishWithError(
          'interrupted',
          'Your voice stopped before 5 seconds. Hold ‘ah’ steadily and try again.'
        );
        return;
      }

      if (now - captureStartedRef.current >= MAX_CAPTURE_MS) {
        void finishWithError(
          'no_voice',
          'We didn’t hear a steady ‘ah’. Find a quiet spot and hold ‘ah’ for at least 5 seconds.'
        );
        return;
      }

      setState((current) => {
        if (current.soundPresenceMs === 0 && current.sustainedMs === 0) return current;
        return { ...current, soundPresenceMs: 0, sustainedMs: 0 };
      });
    };

    const intervalId = setInterval(tick, POLL_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, [state.phase, recorder, finishSuccess, finishWithError]);

  useEffect(() => {
    return () => {
      runRef.current += 1;
      void stopCapture();
    };
  }, [stopCapture]);

  return {
    ...state,
    start,
    cancel,
  };
}
