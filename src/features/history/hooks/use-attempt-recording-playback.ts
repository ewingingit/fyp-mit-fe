import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { resolveAttemptRecordingUri } from '@/features/history/history-recordings';
import { getUserFacingError } from '@/utils/errors';

type PlaybackPhase = 'idle' | 'loading' | 'playing';

export function useAttemptRecordingPlayback() {
  const player = useAudioPlayer(null, { updateInterval: 200 });
  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(null);
  const [phase, setPhase] = useState<PlaybackPhase>('idle');
  const [error, setError] = useState<{ attemptId: string; message: string } | null>(
    null
  );
  const requestRef = useRef(0);
  const playingRef = useRef(false);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
      playingRef.current = false;
    };
  }, []);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (!status.didJustFinish || !playingRef.current) return;
      playingRef.current = false;
      setPhase('idle');
      setActiveAttemptId(null);
    });
    return () => subscription.remove();
  }, [player]);

  const stop = useCallback(() => {
    requestRef.current += 1;
    playingRef.current = false;
    try {
      player.pause();
    } catch {
      // Player may already be released while the screen is leaving.
    }
    try {
      void player.seekTo(0).catch(() => {
        // Seeking back to the start is best effort.
      });
    } catch {
      // Player may already be released while the screen is leaving.
    }
    setPhase('idle');
    setActiveAttemptId(null);
    setError(null);
  }, [player]);

  const toggle = useCallback(
    async (attemptId: string, localRecordingUri: string | null) => {
      if (
        (phase === 'playing' || phase === 'loading') &&
        activeAttemptId === attemptId
      ) {
        requestRef.current += 1;
        playingRef.current = false;
        try {
          player.pause();
        } catch {
          // Ignore release errors during stop.
        }
        try {
          await player.seekTo(0);
        } catch {
          // Player may already be released while the screen is leaving.
        }
        setPhase('idle');
        setActiveAttemptId(null);
        return;
      }

      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      playingRef.current = false;
      if (phase === 'playing' || phase === 'loading') {
        try {
          player.pause();
        } catch {
          // Ignore release errors before loading the next recording.
        }
      }

      setError(null);
      setActiveAttemptId(attemptId);
      setPhase('loading');

      try {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        const uri = await resolveAttemptRecordingUri(attemptId, localRecordingUri);
        if (requestRef.current !== requestId) return;

        if (!uri) {
          setActiveAttemptId(null);
          setPhase('idle');
          setError({
            attemptId,
            message: 'This recording is no longer available on this device.',
          });
          return;
        }

        player.replace({ uri });
        playingRef.current = true;
        player.play();
        setPhase('playing');
      } catch (playbackError) {
        if (requestRef.current !== requestId) return;
        playingRef.current = false;
        setPhase('idle');
        setActiveAttemptId(null);
        setError({
          attemptId,
          message: getUserFacingError(
            playbackError,
            'Could not play this recording. It may no longer be available on this device.'
          ),
        });
      }
    },
    [activeAttemptId, phase, player]
  );

  return {
    toggle,
    stop,
    playingAttemptId: phase === 'playing' ? activeAttemptId : null,
    loadingAttemptId: phase === 'loading' ? activeAttemptId : null,
    error,
  };
}
