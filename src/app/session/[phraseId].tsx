import { RecordingPresets, useAudioRecorder } from 'expo-audio';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { overrideAttempt, submitAttempt } from '@/api/attempts';
import { listPhrases } from '@/api/phrases';
import { createSession, getSession } from '@/api/sessions';
import type { AttemptResult, Phrase, TherapySession } from '@/api/types';
import {
  requestMicrophoneAccess,
  setPlaybackAudioMode,
  startRecorder,
  stopRecorder,
} from '@/audio/recorder';
import { buildAttemptFormData } from '@/audio/upload';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { ROUTES } from '@/constants/routes';
import {
  AttemptPollTimeoutError,
  waitForAttempt,
} from '@/features/attempts/poll-attempt';
import { useCalibrationStatus } from '@/features/calibration/calibration-status';
import {
  mergeAttemptSnapshots,
  recordCreatedAttempt,
} from '@/features/history/history-store';
import {
  PhaseIntroOverlay,
  type IntroCardContent,
} from '@/features/therapy/components/phase-intro-overlay';
import { PhaseProgress } from '@/features/therapy/components/phase-progress';
import {
  EvaluatingPanel,
  RetryPanel,
  SessionSummary,
} from '@/features/therapy/components/session-panels';
import { StepCompleteOverlay } from '@/features/therapy/components/step-complete-overlay';
import { TherapyActivityView } from '@/features/therapy/components/therapy-activity-view';
import { useBeatClock } from '@/features/therapy/hooks/use-beat-clock';
import { useSessionAudio } from '@/features/therapy/hooks/use-session-audio';
import {
  CLINICAL_STEPS,
  FADED_TRIAL_COUNT,
  FADED_TRIAL_INTERLUDE_MS,
  LISTEN_REPETITION_COUNT,
  LISTEN_REPETITION_GAP_MS,
  backendPhaseForStep,
  stepTitle,
  type ActivityStage,
  type ClinicalStep,
} from '@/features/therapy/types';
import { useTheme } from '@/hooks/use-theme';
import { getAttemptFailureMessage, getUserFacingError } from '@/utils/errors';
import { clamp, nowMs } from '@/utils/time';

type StepState = 'intro' | 'active' | 'evaluating' | 'retry' | 'complete' | 'final';
type SessionState = 'creating' | 'ready' | 'error';

type RetryContext =
  | { kind: 'step1' }
  | { kind: 'step2' }
  | { kind: 'step3' }
  | { kind: 'step4-trial'; trialIndex: number }
  | { kind: 'step4-restart' }
  | { kind: 'step5' }
  | { kind: 'step6' }
  | {
      kind: 'finish-attempt';
      step: ClinicalStep;
      trialIndex: number;
      attemptId: string;
    };

const DELAYED_RECALL_PAUSE_MS = 4000;
const MIN_RECORDING_MS = 250;
const MAX_RESPONSE_RECORDING_MS = 20_000;
const STEP1_BEAT_COUNT = 8;

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function mergeAttemptCounters(
  counters: Record<3 | 4 | 5, number>,
  session: TherapySession | null
) {
  for (const attempt of session?.phase_results ?? []) {
    if (
      attempt.phase_number === 3 ||
      attempt.phase_number === 4 ||
      attempt.phase_number === 5
    ) {
      counters[attempt.phase_number] = Math.max(
        counters[attempt.phase_number],
        attempt.attempt_number
      );
    }
  }
}

function hasPassedPhase(session: TherapySession, phase: 3 | 4 | 5) {
  return (session.phase_results ?? []).some(
    (attempt) => attempt.phase_number === phase && attempt.passed
  );
}

function sessionReflectsAttempt(
  session: TherapySession,
  attempt: AttemptResult
): boolean {
  const stored = (session.phase_results ?? []).find(
    (item) => item.id === attempt.id
  );
  if (!stored) return false;
  if (stored.evaluation_status !== attempt.evaluation_status) return false;
  if (stored.passed !== attempt.passed) return false;
  if (stored.overridden !== attempt.overridden) return false;

  if (attempt.passed) {
    if (attempt.phase_number === 3) return session.current_phase >= 4;
    if (attempt.phase_number === 4) return session.current_phase >= 5;
    if (attempt.phase_number === 5) return session.status === 'completed';
  }

  return true;
}

/**
 * The backend marks an attempt terminal just before it refreshes the session
 * summary. Re-read until both views agree so completion screens never show a
 * stale phase or final score.
 */
async function fetchSessionAfterAttempt(
  sessionId: string,
  attempt: AttemptResult,
  shouldStop: () => boolean
): Promise<TherapySession> {
  const deadline = Date.now() + 8000;
  let session = await getSession(sessionId);

  while (
    !sessionReflectsAttempt(session, attempt) &&
    !shouldStop() &&
    Date.now() < deadline
  ) {
    await sleep(350);
    if (shouldStop()) break;
    session = await getSession(sessionId);
  }

  return session;
}

function retryContextForStep(step: ClinicalStep, trialIndex: number): RetryContext {
  if (step === 4) return { kind: 'step4-trial', trialIndex };
  if (step === 5) return { kind: 'step5' };
  if (step === 6) return { kind: 'step6' };
  if (step === 1) return { kind: 'step1' };
  if (step === 2) return { kind: 'step2' };
  return { kind: 'step3' };
}

/**
 * Intro copy is owned by this calling screen, not by a shared registry.
 * Each phase passes its own variable-length card list to PhaseIntroOverlay.
 */
function buildIntroCards(step: ClinicalStep, phrase: Phrase): IntroCardContent[] {
  if (step === 1) {
    return [
      {
        title: 'Listen to the beat',
        body: `The metronome will play 8 beats at ${phrase.bpm} BPM. Just listen along for now.`,
      },
    ];
  }

  if (step === 2) {
    return [
      {
        title: 'Feel the pulse',
        body: `The metronome will keep a steady ${phrase.bpm} BPM beat.`,
      },
      {
        title: 'Tap each beat',
        body: 'Tap the orb in time with every click. Keep listening only — no singing.',
      },
    ];
  }

  if (step === 3) {
    return [
      {
        title: 'Hear the phrase',
        body: `The intoned phrase plays twice with a steady ${phrase.bpm} BPM metronome and a ${Math.round(LISTEN_REPETITION_GAP_MS / 1000)}-second pause in between. Tap each beat as you listen — no singing yet.`,
      },
    ];
  }

  if (step === 4) {
    return [
      {
        title: 'Sing with the model',
        body: 'Tap the orb and sing the phrase along with the model voice across three repetitions.',
      },
      {
        title: 'Follow the fading cue',
        body: 'The model fades gradually: 100% to 75%, then 75% to 35%, then 35% to silence.',
      },
      {
        title: 'Your voice is recorded',
        body: 'Sing naturally and tap each beat. Every repetition is recorded for accuracy scoring.',
      },
    ];
  }

  if (step === 5) {
    return [
      {
        title: 'Listen once',
        body: 'The model phrase plays one time.',
      },
      {
        title: 'Sing on your own',
        body: 'After a short silent pause, sing the phrase while tapping the orb. Recording is on.',
      },
    ];
  }

  return [
    {
      title: 'Use the phrase',
      body: `A real-life prompt will ask for the phrase: “${phrase.question_prompt || 'Respond with the phrase.'}”`,
    },
    {
      title: 'Respond aloud',
      body: 'Speak or chant the phrase in your own way. Recording is on.',
    },
  ];
}

export default function TherapySessionScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { phraseId } = useLocalSearchParams<{ phraseId?: string }>();
  const {
    isCalibrated,
    isLoading: isCalibrationLoading,
    error: calibrationError,
    refresh: refreshCalibration,
  } = useCalibrationStatus();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const [phrase, setPhrase] = useState<Phrase | null>(null);
  const [phraseLoading, setPhraseLoading] = useState(true);
  const [phraseError, setPhraseError] = useState<string | null>(null);
  const [phraseReloadKey, setPhraseReloadKey] = useState(0);

  const [session, setSession] = useState<TherapySession | null>(null);
  const [sessionState, setSessionState] = useState<SessionState>('creating');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionRetryKey, setSessionRetryKey] = useState(0);

  const [step, setStep] = useState<ClinicalStep>(1);
  const [stepState, setStepState] = useState<StepState>('intro');
  const [trialIndex, setTrialIndex] = useState(0);
  const [stage, setStageState] = useState<ActivityStage>('idle');
  const [statusText, setStatusText] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [retryContext, setRetryContext] = useState<RetryContext | null>(null);
  const [failureAttemptId, setFailureAttemptId] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [replayError, setReplayError] = useState<string | null>(null);
  const [skipping, setSkipping] = useState(false);

  const sessionIdRef = useRef<string | null>(null);
  const attemptCounterRef = useRef<Record<3 | 4 | 5, number>>({ 3: 0, 4: 0, 5: 0 });
  const runTokenRef = useRef(0);
  const step6TimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<ActivityStage>('idle');
  const responseStartRef = useRef<number | null>(null);
  const tapTimestampsRef = useRef<number[]>([]);
  const lastTapRef = useRef(0);
  const step6StartRef = useRef(0);
  const step6FinishingRef = useRef(false);
  const step6StartingRef = useRef(false);

  const {
    ensureReady,
    stopAll,
    playMetronome,
    playReference,
    playSyncedReference,
    playFadedReference,
    waitForReferenceEnd,
    getClockSnapshot,
  } = useSessionAudio(phrase);

  const beatMs = phrase ? 60000 / phrase.bpm : 1000;
  const syllableCount =
    phrase?.syllable_onsets_ms?.length || phrase?.syllables?.length || 1;
  const referenceDurationMs = syllableCount * beatMs;
  const activePhraseId = phrase?.id ?? null;

  const beatClockActive =
    stepState === 'active' && (step === 1 || step === 2 || step === 3 || step === 4);
  const beatIndex = useBeatClock(getClockSnapshot, beatMs, beatClockActive);

  const getBeatProgress = useCallback(() => {
    const snapshot = getClockSnapshot();
    if (!snapshot) return null;
    const beats = snapshot.timeMs / beatMs;
    return beats - Math.floor(beats);
  }, [beatMs, getClockSnapshot]);

  useEffect(() => {
    if (!phraseId) return;

    let cancelled = false;

    listPhrases()
      .then((items) => {
        if (cancelled) return;
        const found = items.find((item) => item.id === phraseId);
        if (!found) {
          setPhrase(null);
          setPhraseError('This phrase could not be found in the library.');
          return;
        }
        setPhrase(found);
      })
      .catch((error) => {
        if (cancelled) return;
        setPhrase(null);
        setPhraseError(getUserFacingError(error, 'Could not load this phrase.'));
      })
      .finally(() => {
        if (!cancelled) setPhraseLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [phraseId, phraseReloadKey]);

  useEffect(() => {
    if (!isCalibrated || !activePhraseId) return;

    let cancelled = false;

    createSession(activePhraseId)
      .then((created) => {
        if (cancelled) return;
        sessionIdRef.current = created.id;
        mergeAttemptCounters(attemptCounterRef.current, created);
        setSession(created);
        setSessionState('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        setSessionError(getUserFacingError(error, 'Could not start the therapy session.'));
        setSessionState('error');
      });

    return () => {
      cancelled = true;
    };
  }, [isCalibrated, activePhraseId, sessionRetryKey]);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      if (step6TimerRef.current) {
        clearTimeout(step6TimerRef.current);
        step6TimerRef.current = null;
      }
      stopAll();
      if (recorder.isRecording) {
        try {
          void recorder
            .stop()
            .catch(() => {})
            .finally(() => {
              void setPlaybackAudioMode();
            });
        } catch {
          void setPlaybackAudioMode();
        }
      } else {
        void setPlaybackAudioMode();
      }
    };
  }, [stopAll, recorder]);

  function clearStep6Timer() {
    if (step6TimerRef.current) {
      clearTimeout(step6TimerRef.current);
      step6TimerRef.current = null;
    }
  }

  function beginRun() {
    runTokenRef.current += 1;
    const token = runTokenRef.current;
    clearStep6Timer();
    return token;
  }

  function isCurrentRun(token: number) {
    return runTokenRef.current === token;
  }

  function updateStage(next: ActivityStage) {
    stageRef.current = next;
    setStageState(next);
  }

  async function cancelActiveRecording() {
    try {
      if (recorder.isRecording) await recorder.stop();
    } catch {
      // The recorder may already have been released.
    }
    await setPlaybackAudioMode();
  }

  function failWith(
    token: number,
    message: string,
    context: RetryContext,
    attemptId: string | null
  ) {
    if (!isCurrentRun(token)) return;
    clearStep6Timer();
    stopAll();
    responseStartRef.current = null;
    setStatusText(null);
    setStepState('retry');
    setStepError(message);
    setRetryContext(context);
    setFailureAttemptId(attemptId);
    updateStage('idle');
  }

  function completeStep(token: number, completedStep: ClinicalStep) {
    if (!isCurrentRun(token)) return;
    clearStep6Timer();
    stopAll();
    responseStartRef.current = null;
    setStatusText(null);
    setStepError(null);
    setRetryContext(null);
    setFailureAttemptId(null);
    setReplayError(null);
    updateStage('idle');
    setStep(completedStep);
    setStepState('complete');
  }

  async function waitForMetronomeBeats(token: number, beatCount: number) {
    const beatDurationMs = 60000 / (phrase?.bpm ?? 55);
    let epoch = Number.NaN;
    let wraps = 0;
    let previousMs = 0;
    const deadline = nowMs() + beatDurationMs * beatCount + 3000;

    while (isCurrentRun(token) && nowMs() < deadline) {
      const snapshot = getClockSnapshot();
      if (snapshot?.loops) {
        if (snapshot.epoch !== epoch) {
          epoch = snapshot.epoch;
          wraps = 0;
          previousMs = snapshot.timeMs;
        }
        if (snapshot.timeMs < previousMs - beatDurationMs * 0.5) wraps += 1;
        previousMs = snapshot.timeMs;
        if (wraps >= beatCount - 1) {
          // The final beat just started; let its click finish before stopping the loop.
          await sleep(Math.min(180, beatDurationMs * 0.4));
          return;
        }
      }
      await sleep(32);
    }
  }

  async function runStep1() {
    const token = beginRun();
    if (!phrase) return;
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);

    try {
      stopAll();
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;
      await setPlaybackAudioMode();
      stopAll();

      await playMetronome(1);
      if (!isCurrentRun(token)) return;
      await waitForMetronomeBeats(token, STEP1_BEAT_COUNT);
      if (!isCurrentRun(token)) return;
      completeStep(token, 1);
    } catch (error) {
      failWith(
        token,
        getUserFacingError(error, 'Could not play the metronome.'),
        { kind: 'step1' },
        null
      );
    }
  }

  async function runStep2() {
    const token = beginRun();
    if (!phrase) return;
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);

    try {
      stopAll();
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;
      await setPlaybackAudioMode();
      stopAll();

      const duration = clamp(beatMs * 8, 6000, 10000);
      await playMetronome(1);
      if (!isCurrentRun(token)) return;
      await sleep(duration);
      if (!isCurrentRun(token)) return;
      completeStep(token, 2);
    } catch (error) {
      failWith(
        token,
        getUserFacingError(error, 'Could not play the metronome.'),
        { kind: 'step2' },
        null
      );
    }
  }

  async function runStep3() {
    const token = beginRun();
    if (!phrase) return;
    setTrialIndex(0);
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);
    updateStage('listen');

    try {
      stopAll();
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;
      await setPlaybackAudioMode();
      stopAll();

      for (let repetition = 0; repetition < LISTEN_REPETITION_COUNT; repetition += 1) {
        if (repetition > 0) {
          stopAll();
          setTrialIndex(repetition);
          updateStage('gap');
          await sleep(LISTEN_REPETITION_GAP_MS);
          if (!isCurrentRun(token)) return;
          updateStage('listen');
        }

        await playSyncedReference();
        if (!isCurrentRun(token)) return;
        await waitForReferenceEnd(
          () => !isCurrentRun(token),
          referenceDurationMs + 4000
        );
        if (!isCurrentRun(token)) return;
        stopAll();
      }

      await sleep(350);
      if (!isCurrentRun(token)) return;
      completeStep(token, 3);
    } catch (error) {
      failWith(
        token,
        getUserFacingError(error, 'Could not play the phrase audio.'),
        { kind: 'step3' },
        null
      );
    }
  }

  async function runStep4Trial(trial: number) {
    const token = beginRun();
    if (!phrase) return;
    setTrialIndex(trial);
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);
    setReplayError(null);
    updateStage('trial');

    try {
      stopAll();
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;

      const granted = await requestMicrophoneAccess();
      if (!isCurrentRun(token)) return;
      if (!granted) {
        failWith(
          token,
          'Microphone access is needed to record your singing. Allow microphone access and try again.',
          { kind: 'step4-trial', trialIndex: trial },
          null
        );
        return;
      }

      stopAll();
      await startRecorder(recorder);
      if (!isCurrentRun(token)) {
        await cancelActiveRecording();
        return;
      }

      const startedAt = nowMs();
      tapTimestampsRef.current = [];
      lastTapRef.current = 0;
      responseStartRef.current = startedAt;
      await playFadedReference(trial);
      if (!isCurrentRun(token)) {
        responseStartRef.current = null;
        await cancelActiveRecording();
        return;
      }

      await waitForReferenceEnd(
        () => !isCurrentRun(token),
        referenceDurationMs + 4000
      );
      if (!isCurrentRun(token)) {
        responseStartRef.current = null;
        await cancelActiveRecording();
        return;
      }

      stopAll();
      await sleep(700);
      if (!isCurrentRun(token)) {
        responseStartRef.current = null;
        await cancelActiveRecording();
        return;
      }

      const elapsed = Math.max(MIN_RECORDING_MS, Math.round(nowMs() - startedAt));
      const taps = tapTimestampsRef.current.slice();
      responseStartRef.current = null;
      const uri = await stopRecorder(recorder);
      if (!isCurrentRun(token)) return;
      if (!uri) {
        throw new Error('The recording could not be saved. Please try again.');
      }

      await submitAttemptFlow(token, {
        step: 4,
        trialIndex: trial,
        uri,
        tapTimestampsMs: taps,
        activeStartMs: 0,
        activeEndMs: elapsed,
      });
    } catch (error) {
      responseStartRef.current = null;
      await cancelActiveRecording();
      failWith(
        token,
        getUserFacingError(error, 'Could not record this repetition.'),
        { kind: 'step4-trial', trialIndex: trial },
        null
      );
    }
  }

  async function runStep5() {
    const token = beginRun();
    if (!phrase) return;
    setTrialIndex(0);
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);
    setReplayError(null);
    updateStage('listen');

    try {
      stopAll();
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;

      const granted = await requestMicrophoneAccess();
      if (!isCurrentRun(token)) return;
      if (!granted) {
        failWith(
          token,
          'Microphone access is needed to record your singing. Allow microphone access and try again.',
          { kind: 'step5' },
          null
        );
        return;
      }

      stopAll();
      await setPlaybackAudioMode();
      await playReference(1);
      if (!isCurrentRun(token)) return;
      await sleep(referenceDurationMs + 300);
      if (!isCurrentRun(token)) return;
      stopAll();

      updateStage('pause');
      await sleep(DELAYED_RECALL_PAUSE_MS);
      if (!isCurrentRun(token)) return;

      tapTimestampsRef.current = [];
      lastTapRef.current = 0;
      await startRecorder(recorder);
      if (!isCurrentRun(token)) {
        await cancelActiveRecording();
        return;
      }

      const startedAt = nowMs();
      responseStartRef.current = startedAt;
      updateStage('respond');
      await sleep(referenceDurationMs + 900);
      if (!isCurrentRun(token)) {
        await cancelActiveRecording();
        return;
      }

      const elapsed = Math.max(MIN_RECORDING_MS, Math.round(nowMs() - startedAt));
      const uri = await stopRecorder(recorder);
      responseStartRef.current = null;
      if (!isCurrentRun(token)) return;
      if (!uri) {
        throw new Error('The recording could not be saved. Please try again.');
      }

      await submitAttemptFlow(token, {
        step: 5,
        trialIndex: 0,
        uri,
        tapTimestampsMs: tapTimestampsRef.current.slice(),
        activeStartMs: 0,
        activeEndMs: elapsed,
      });
    } catch (error) {
      await cancelActiveRecording();
      responseStartRef.current = null;
      failWith(
        token,
        getUserFacingError(error, 'Could not record this step.'),
        { kind: 'step5' },
        null
      );
    }
  }

  async function startStep6Recording() {
    if (step6StartingRef.current) return;
    step6StartingRef.current = true;
    const token = beginRun();
    if (!phrase) {
      step6StartingRef.current = false;
      return;
    }
    step6FinishingRef.current = false;
    setStepState('active');
    setStepError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);
    setReplayError(null);
    updateStage('idle');

    try {
      stopAll();
      await setPlaybackAudioMode();
      const granted = await requestMicrophoneAccess();
      if (!isCurrentRun(token)) {
        step6StartingRef.current = false;
        return;
      }
      if (!granted) {
        step6StartingRef.current = false;
        failWith(
          token,
          'Microphone access is needed to record your response. Allow microphone access and try again.',
          { kind: 'step6' },
          null
        );
        return;
      }

      stopAll();
      await startRecorder(recorder);
      if (!isCurrentRun(token)) {
        step6StartingRef.current = false;
        await cancelActiveRecording();
        return;
      }

      step6StartingRef.current = false;
      step6StartRef.current = nowMs();
      updateStage('respond');
      clearStep6Timer();
      step6TimerRef.current = setTimeout(() => {
        void finishStep6Recording();
      }, MAX_RESPONSE_RECORDING_MS);
    } catch (error) {
      step6StartingRef.current = false;
      await cancelActiveRecording();
      failWith(
        token,
        getUserFacingError(error, 'Could not start recording.'),
        { kind: 'step6' },
        null
      );
    }
  }

  async function finishStep6Recording() {
    if (step6FinishingRef.current) return;
    if (stageRef.current !== 'respond') return;
    step6FinishingRef.current = true;
    const token = beginRun();
    clearStep6Timer();

    if (!recorder.isRecording) {
      failWith(
        token,
        'Recording stopped before it could finish. Please try again.',
        { kind: 'step6' },
        null
      );
      return;
    }

    setStepState('evaluating');
    setStatusText('Finishing recording…');
    setStepError(null);

    try {
      const elapsed = Math.max(0, Math.round(nowMs() - step6StartRef.current));
      const uri = await stopRecorder(recorder);
      if (!isCurrentRun(token)) return;

      if (elapsed < MIN_RECORDING_MS) {
        failWith(
          token,
          'The recording was too short. Please try again.',
          { kind: 'step6' },
          null
        );
        return;
      }

      if (!uri) {
        throw new Error('The recording could not be saved. Please try again.');
      }

      await submitAttemptFlow(token, {
        step: 6,
        trialIndex: 0,
        uri,
        tapTimestampsMs: [],
        activeStartMs: 0,
        activeEndMs: elapsed,
      });
    } catch (error) {
      await cancelActiveRecording();
      failWith(
        token,
        getUserFacingError(error, 'Could not finish the recording. Please try again.'),
        { kind: 'step6' },
        null
      );
    }
  }

  async function submitAttemptFlow(
    token: number,
    params: {
      step: 4 | 5 | 6;
      trialIndex: number;
      uri: string;
      tapTimestampsMs: number[];
      activeStartMs: number;
      activeEndMs: number;
    }
  ) {
    const sessionId = sessionIdRef.current;
    const phaseNumber = backendPhaseForStep(params.step);
    if (!sessionId || !phaseNumber) {
      failWith(
        token,
        'The therapy session is not ready yet. Please try again.',
        retryContextForStep(params.step, params.trialIndex),
        null
      );
      return;
    }

    setStepState('evaluating');
    setStepError(null);
    setFailureAttemptId(null);
    setStatusText(
      params.step === 4
        ? `Uploading repetition ${params.trialIndex + 1} of ${FADED_TRIAL_COUNT}…`
        : 'Uploading recording…'
    );

    let created: AttemptResult;
    try {
      const attemptNumber = attemptCounterRef.current[phaseNumber] + 1;
      attemptCounterRef.current[phaseNumber] = attemptNumber;

      const formData = await buildAttemptFormData(params.uri, {
        phase_number: phaseNumber,
        attempt_number: attemptNumber,
        tap_timestamps_ms: params.tapTimestampsMs,
        active_start_ms: params.activeStartMs,
        active_end_ms: params.activeEndMs,
      });
      if (!isCurrentRun(token)) return;
      created = await submitAttempt(sessionId, formData);
    } catch (error) {
      if (!isCurrentRun(token)) return;
      failWith(
        token,
        getUserFacingError(error, 'Could not upload the recording. Please try again.'),
        retryContextForStep(params.step, params.trialIndex),
        null
      );
      return;
    }

    if (!isCurrentRun(token)) return;

    try {
      await recordCreatedAttempt({
        phraseId: phrase?.id ?? phraseId ?? '',
        phraseText: phrase?.text ?? 'Therapy phrase',
        bpm: phrase?.bpm ?? null,
        attempt: created,
        recordingUri: params.uri,
      });
    } catch {
      // Local history is best effort; scoring continues on the backend.
    }
    if (!isCurrentRun(token)) return;

    await finishAttemptEvaluation(token, params.step, params.trialIndex, created.id);
  }

  async function finishAttemptEvaluation(
    token: number,
    attemptStep: ClinicalStep,
    trial: number,
    attemptId: string
  ) {
    setStepState('evaluating');
    setStepError(null);
    const scoringLabel =
      attemptStep === 4
        ? `Scoring repetition ${trial + 1} of ${FADED_TRIAL_COUNT}…`
        : 'Scoring recording…';
    const waitingLabel =
      attemptStep === 4
        ? `Waiting to score repetition ${trial + 1} of ${FADED_TRIAL_COUNT}…`
        : 'Waiting to score recording…';
    setStatusText(scoringLabel);

    let finalAttempt: AttemptResult;
    try {
      finalAttempt = await waitForAttempt(attemptId, {
        onStatus: (attempt) => {
          if (!isCurrentRun(token)) return;
          setStatusText(
            attempt.evaluation_status === 'processing' ? scoringLabel : waitingLabel
          );
        },
        shouldStop: () => !isCurrentRun(token),
      });
    } catch (error) {
      if (!isCurrentRun(token)) return;
      const message =
        error instanceof AttemptPollTimeoutError
          ? 'Scoring is taking longer than expected. You can check again or skip this step.'
          : getUserFacingError(error, 'Could not get the scoring result.');
      failWith(
        token,
        message,
        {
          kind: 'finish-attempt',
          step: attemptStep,
          trialIndex: trial,
          attemptId,
        },
        attemptId
      );
      return;
    }

    if (!isCurrentRun(token)) return;

    try {
      await mergeAttemptSnapshots([finalAttempt]);
    } catch {
      // History status refresh is best effort; backend remains authoritative.
    }
    if (!isCurrentRun(token)) return;

    const sessionId = sessionIdRef.current;
    if (!sessionId) {
      failWith(
        token,
        'The therapy session is not ready yet.',
        {
          kind: 'finish-attempt',
          step: attemptStep,
          trialIndex: trial,
          attemptId,
        },
        attemptId
      );
      return;
    }

    setStatusText('Updating session…');
    let refreshed: TherapySession;
    try {
      refreshed = await fetchSessionAfterAttempt(
        sessionId,
        finalAttempt,
        () => !isCurrentRun(token)
      );
    } catch (error) {
      if (!isCurrentRun(token)) return;
      failWith(
        token,
        getUserFacingError(error, 'Could not refresh the therapy session.'),
        {
          kind: 'finish-attempt',
          step: attemptStep,
          trialIndex: trial,
          attemptId,
        },
        attemptId
      );
      return;
    }

    if (!isCurrentRun(token)) return;
    setSession(refreshed);
    mergeAttemptCounters(attemptCounterRef.current, refreshed);

    if (finalAttempt.evaluation_status === 'failed') {
      failWith(
        token,
        getAttemptFailureMessage(finalAttempt),
        retryContextForStep(attemptStep, trial),
        attemptId
      );
      return;
    }

    if (attemptStep === 4) {
      if (trial < FADED_TRIAL_COUNT - 1) {
        const nextTrial = trial + 1;
        setTrialIndex(nextTrial);
        setStatusText(null);
        setStepError(null);
        setFailureAttemptId(null);
        updateStage('interlude');
        setStepState('active');
        await sleep(FADED_TRIAL_INTERLUDE_MS);
        if (!isCurrentRun(token)) return;
        void runStep4Trial(nextTrial);
        return;
      }

      if (finalAttempt.passed || hasPassedPhase(refreshed, 3)) {
        completeStep(token, 4);
      } else {
        failWith(
          token,
          'No repetition passed yet. You can repeat the three repetitions or skip this step.',
          { kind: 'step4-restart' },
          attemptId
        );
      }
      return;
    }

    if (finalAttempt.passed) {
      completeStep(token, attemptStep);
    } else {
      failWith(
        token,
        'This recording did not pass yet. You can try again or skip this step.',
        retryContextForStep(attemptStep, trial),
        attemptId
      );
    }
  }

  function handleIntroComplete() {
    if (stepState !== 'intro' || !phrase) return;
    setStepError(null);
    setReplayError(null);
    setStatusText(null);
    setFailureAttemptId(null);
    setRetryContext(null);
    setTrialIndex(0);
    updateStage('idle');
    setStepState('active');

    if (step === 1) void runStep1();
    else if (step === 2) void runStep2();
    else if (step === 3) void runStep3();
    else if (step === 4) void runStep4Trial(0);
    else if (step === 5) void runStep5();
    // Step 6 waits for the patient to tap Start recording.
  }

  function handleRetry() {
    if (!retryContext) return;
    setStepError(null);
    setReplayError(null);
    setFailureAttemptId(null);
    const context = retryContext;
    setRetryContext(null);

    if (context.kind === 'finish-attempt') {
      const token = beginRun();
      setStepState('evaluating');
      void finishAttemptEvaluation(
        token,
        context.step,
        context.trialIndex,
        context.attemptId
      );
      return;
    }

    if (context.kind === 'step1') void runStep1();
    else if (context.kind === 'step2') void runStep2();
    else if (context.kind === 'step3') void runStep3();
    else if (context.kind === 'step4-trial') void runStep4Trial(context.trialIndex);
    else if (context.kind === 'step4-restart') void runStep4Trial(0);
    else if (context.kind === 'step5') void runStep5();
    else if (context.kind === 'step6') {
      step6FinishingRef.current = false;
      updateStage('idle');
      setStepState('active');
    }
  }

  async function handleSkipStep() {
    const sessionId = sessionIdRef.current;
    if (!failureAttemptId || skipping || !sessionId) return;
    const token = beginRun();
    setSkipping(true);
    setStepError(null);

    try {
      const updated = await overrideAttempt(failureAttemptId);
      void mergeAttemptSnapshots([updated]).catch(() => {});
      const refreshed = await fetchSessionAfterAttempt(
        sessionId,
        updated,
        () => !isCurrentRun(token)
      );
      if (!isCurrentRun(token)) return;
      setSession(refreshed);
      mergeAttemptCounters(attemptCounterRef.current, refreshed);
      completeStep(token, step);
    } catch (error) {
      if (!isCurrentRun(token)) return;
      setStepError(getUserFacingError(error, 'Could not skip this step. Please try again.'));
    } finally {
      if (isCurrentRun(token)) setSkipping(false);
    }
  }

  function handleNext() {
    if (stepState !== 'complete') return;
    beginRun();
    setReplaying(false);
    stopAll();
    setReplayError(null);

    if (step < 6) {
      setStep((step + 1) as ClinicalStep);
      setTrialIndex(0);
      updateStage('idle');
      setStatusText(null);
      setStepError(null);
      setRetryContext(null);
      setFailureAttemptId(null);
      setStepState('intro');
    } else {
      setStepState('final');
      setStatusText(null);
    }
  }

  async function replayStep() {
    if (stepState !== 'complete' || replaying || !phrase) return;
    const token = beginRun();
    setReplaying(true);
    setReplayError(null);

    try {
      await setPlaybackAudioMode();
      await ensureReady();
      if (!isCurrentRun(token)) return;
      await setPlaybackAudioMode();
      stopAll();

      if (step === 1 || step === 2) {
        await playMetronome(1);
        await sleep(clamp(beatMs * 4, 2500, 4000));
      } else if (step === 3 || step === 4) {
        await playSyncedReference();
        if (!isCurrentRun(token)) return;
        await waitForReferenceEnd(
          () => !isCurrentRun(token),
          referenceDurationMs + 4000
        );
      } else {
        await playReference(1);
        await sleep(referenceDurationMs + 300);
      }

      if (!isCurrentRun(token)) return;
      stopAll();
    } catch (error) {
      if (!isCurrentRun(token)) return;
      stopAll();
      setReplayError(
        getUserFacingError(error, 'Could not replay the step audio.')
      );
    } finally {
      if (isCurrentRun(token)) setReplaying(false);
    }
  }

  function handleActiveTap() {
    if (stepState !== 'active') return;
    if (step !== 4 && step !== 5) return;
    const expectedStage = step === 4 ? 'trial' : 'respond';
    if (stageRef.current !== expectedStage || responseStartRef.current === null) return;
    const relative = Math.max(
      lastTapRef.current,
      Math.round(nowMs() - responseStartRef.current)
    );
    lastTapRef.current = relative;
    tapTimestampsRef.current.push(relative);
  }

  if (isCalibrationLoading) {
    return (
      <Screen>
        <ScreenHeader
          title="Checking calibration"
          subtitle="Confirming your saved voice calibration before starting the session."
        />
        <PlaceholderCard
          icon={{ ios: 'mic', android: 'mic', web: 'mic' }}
          title="Checking voice calibration…"
          body="Looking for an existing calibration recording on your account."
        >
          <ActivityIndicator size="small" color={theme.primary} />
        </PlaceholderCard>
      </Screen>
    );
  }

  if (calibrationError) {
    return (
      <Screen>
        <ScreenHeader title="Calibration unavailable" />
        <PlaceholderCard
          icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
          title="Couldn’t check voice calibration"
          body={calibrationError}
        >
          <AppButton
            label="Try again"
            variant="secondary"
            onPress={refreshCalibration}
          />
        </PlaceholderCard>
      </Screen>
    );
  }

  if (!isCalibrated) {
    return (
      <Screen>
        <ScreenHeader
          title="Calibration needed"
          subtitle="Complete voice calibration before recording-based therapy."
        />
        <PlaceholderCard
          icon={{ ios: 'mic', android: 'mic', web: 'mic' }}
          title="Calibrate your voice first"
          body="Voice calibration is required before starting a six-step session."
        >
          <AppButton
            label="Go to Calibration"
            onPress={() => router.push(ROUTES.calibration)}
          />
        </PlaceholderCard>
      </Screen>
    );
  }

  if (!phraseId) {
    return (
      <Screen>
        <ScreenHeader title="Session unavailable" />
        <PlaceholderCard
          icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
          title="No phrase selected"
          body="Return to the phrase library and choose a phrase to begin."
        >
          <AppButton
            label="Back to phrases"
            variant="secondary"
            onPress={() => router.replace(ROUTES.therapy)}
          />
        </PlaceholderCard>
      </Screen>
    );
  }

  if (phraseLoading) {
    return (
      <Screen>
        <ScreenHeader title="Preparing session" />
        <View style={styles.stateBlock} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.textSecondary, fontSize: 15 }}>
            Loading phrase…
          </Text>
        </View>
      </Screen>
    );
  }

  if (phraseError || !phrase) {
    return (
      <Screen>
        <ScreenHeader title="Session unavailable" />
        <PlaceholderCard
          icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
          title="Couldn't open this phrase"
          body={phraseError ?? 'This phrase is not available.'}
        >
          <View style={{ gap: 10 }}>
            <AppButton
              label="Try again"
              variant="secondary"
              onPress={() => {
                setPhraseLoading(true);
                setPhraseError(null);
                setPhraseReloadKey((value) => value + 1);
              }}
            />
            <AppButton
              label="Back to phrases"
              variant="secondary"
              onPress={() => router.replace(ROUTES.therapy)}
            />
          </View>
        </PlaceholderCard>
      </Screen>
    );
  }

  if (sessionState === 'creating' || sessionState === 'error' || !session) {
    return (
      <Screen>
        <ScreenHeader title="Preparing session" />
        {sessionState === 'error' ? (
          <PlaceholderCard
            icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
            title="Couldn't start session"
            body={sessionError ?? 'The therapy session could not be started.'}
          >
            <View style={{ gap: 10 }}>
              <AppButton
                label="Try again"
                variant="secondary"
                onPress={() => {
                  sessionIdRef.current = null;
                  setSession(null);
                  setSessionState('creating');
                  setSessionError(null);
                  setSessionRetryKey((value) => value + 1);
                }}
              />
              <AppButton
                label="Back to phrases"
                variant="secondary"
                onPress={() => router.replace(ROUTES.therapy)}
              />
            </View>
          </PlaceholderCard>
        ) : (
          <View style={styles.stateBlock} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.textSecondary, fontSize: 15 }}>
              Preparing session…
            </Text>
          </View>
        )}
      </Screen>
    );
  }

  const isFinal = stepState === 'final';
  const completedCount = isFinal
    ? CLINICAL_STEPS.length
    : stepState === 'complete'
      ? step
      : step - 1;
  const completedSteps = Array.from(
    { length: Math.max(0, completedCount) },
    (_, index) => index + 1
  );
  const introCards = isFinal ? [] : buildIntroCards(step, phrase);
  const overlayVisible = stepState === 'intro' && !isFinal;

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.safeArea, { backgroundColor: theme.background }]}
    >
      <View style={styles.root}>
        <View
          style={styles.inner}
          importantForAccessibility={overlayVisible ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={overlayVisible}
        >
          <ScreenHeader title={isFinal ? 'Session complete' : stepTitle(step)} />
          <PhaseProgress
            steps={CLINICAL_STEPS}
            currentStep={isFinal ? CLINICAL_STEPS.length + 1 : step}
            completedSteps={completedSteps}
          />

          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 15,
              lineHeight: 22,
              fontWeight: '700',
              textAlign: 'center',
            }}
          >
            “{phrase.text}”
          </Text>

          <View style={styles.content}>
            {isFinal ? (
              <SessionSummary
                session={session}
                phrase={phrase}
                onDone={() => router.replace(ROUTES.therapy)}
              />
            ) : stepState === 'active' ? (
              <TherapyActivityView
                step={step}
                phrase={phrase}
                beatIndex={beatIndex}
                stage={stage}
                trialIndex={trialIndex}
                error={null}
                onTap={handleActiveTap}
                getBeatProgress={getBeatProgress}
                onRetry={handleRetry}
                onStartResponse={() => {
                  void startStep6Recording();
                }}
                onFinishResponse={() => {
                  void finishStep6Recording();
                }}
              />
            ) : stepState === 'evaluating' ? (
              <EvaluatingPanel message={statusText ?? 'Scoring recording…'} />
            ) : stepState === 'retry' ? (
              <RetryPanel
                message={stepError ?? 'Something went wrong. Please try again.'}
                onRetry={handleRetry}
                onSkip={
                  failureAttemptId
                    ? () => {
                        void handleSkipStep();
                      }
                    : undefined
                }
                skipping={skipping}
              />
            ) : stepState === 'complete' ? (
              <>
                <View style={styles.centerFill} />
                <StepCompleteOverlay
                  onNext={handleNext}
                  onReplay={() => {
                    void replayStep();
                  }}
                  replaying={replaying}
                  warning={replayError}
                  nextAccessibilityLabel={
                    step < 6
                      ? `Continue to step ${step + 1} of 6: ${stepTitle((step + 1) as ClinicalStep)}`
                      : 'Finish session and view accuracy results'
                  }
                />
              </>
            ) : (
              <View style={styles.centerFill} />
            )}
          </View>
        </View>

        {overlayVisible ? (
          <PhaseIntroOverlay
            phaseTitle={`Step ${step} of 6 · ${stepTitle(step)}`}
            cards={introCards}
            onComplete={handleIntroComplete}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  root: {
    flex: 1,
    position: 'relative',
  },
  inner: {
    flex: 1,
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  centerFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  stateBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 40,
  },
});
