/* eslint-disable react-hooks/immutability -- expo-audio players are imperative SharedObjects updated in place. */
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '@/api/client';
import { fetchPhrasePreview } from '@/api/phrases';
import { getMetronomeUri } from '@/audio/metronome';
import {
  materializePreviewAudio,
  previewAudioCacheKey,
  releasePreviewAudio,
} from '@/audio/preview-audio';
import { getUserFacingError } from '@/utils/errors';

/**
 * Audition state for Create Sentence.
 *
 * Test Phrase uses the backend's non-persisting transient preview
 * (`POST /api/v1/phrases/preview`). It never calls phrase creation, starts
 * microphone recording, creates a session/attempt/score/History entry, or
 * persists draft audio. The generated phrase plays once alongside a metronome
 * at the selected BPM, with Stop during playback and Replay afterwards.
 *
 * Invalidation: `draftRevision` increments on every text or BPM change, which
 * stops playback, releases the transient local preview file, and returns the
 * phase to `idle`. `clear()` does the same for an explicit draft discard.
 */
export type AuditionPhase = 'idle' | 'loading' | 'playing' | 'ready' | 'error';

type UsePhraseAuditionArgs = {
  draftRevision: number;
  text: string;
  bpm: number;
};

type AuditionState = {
  revision: number;
  phase: AuditionPhase;
  error: string | null;
};

function getPreviewErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.semanticCode) {
      case 'SYNTHESIS_UNAVAILABLE':
        return 'Preview audio is temporarily unavailable. Try again in a moment.';
      case 'SYNTHESIS_FAILED':
        return 'The intoned preview could not be generated. Try again.';
      case 'SUPABASE_UNAVAILABLE':
        return 'The preview service is temporarily unavailable. Try again in a moment.';
      case 'CALIBRATION_NOT_FOUND':
        return 'Your calibration could not be found. Recalibrate and try again.';
      case 'INVALID_PHRASE':
        return (
          error.message ||
          'The server could not accept this sentence. Check the text, then try again.'
        );
      case 'VALIDATION_ERROR':
        return 'The server could not accept this sentence or tempo. Check the text and BPM, then try again.';
      default:
        break;
    }
  }

  return getUserFacingError(error, 'Could not generate the phrase preview. Please try again.');
}

export function usePhraseAudition({ draftRevision, text, bpm }: UsePhraseAuditionArgs) {
  const previewPlayer = useAudioPlayer(null, { updateInterval: 100 });
  const metroPlayer = useAudioPlayer(null, { updateInterval: 100 });
  const [state, setState] = useState<AuditionState>({
    revision: -1,
    phase: 'idle',
    error: null,
  });
  const requestRef = useRef(0);
  const loadingRef = useRef(false);
  const playingRef = useRef(false);
  const loadedRef = useRef<{ cacheKey: string; uri: string } | null>(null);

  const phase: AuditionPhase = state.revision === draftRevision ? state.phase : 'idle';
  const error = state.revision === draftRevision ? state.error : null;

  const pausePlayers = useCallback(() => {
    try {
      previewPlayer.pause();
    } catch {
      // Player may already be released while the screen is leaving.
    }
    try {
      metroPlayer.pause();
    } catch {
      // Player may already be released while the screen is leaving.
    }
  }, [previewPlayer, metroPlayer]);

  const releaseLoaded = useCallback(() => {
    const loaded = loadedRef.current;
    loadedRef.current = null;
    if (!loaded) return;
    void releasePreviewAudio(loaded.cacheKey).catch(() => {
      // Best-effort cleanup of a transient cache file.
    });
  }, []);

  useEffect(() => {
    // Any sentence or BPM edit invalidates the current preview and stops playback.
    requestRef.current += 1;
    loadingRef.current = false;
    playingRef.current = false;
    pausePlayers();
    releaseLoaded();
  }, [draftRevision, pausePlayers, releaseLoaded]);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
      loadingRef.current = false;
      playingRef.current = false;
      pausePlayers();
      releaseLoaded();
    };
  }, [pausePlayers, releaseLoaded]);

  useEffect(() => {
    const subscription = previewPlayer.addListener('playbackStatusUpdate', (status) => {
      if (!status.didJustFinish || !playingRef.current) return;
      playingRef.current = false;
      try {
        metroPlayer.pause();
      } catch {
        // Ignore release errors during cleanup.
      }
      setState((current) =>
        current.phase === 'playing' ? { ...current, phase: 'ready', error: null } : current
      );
    });
    return () => subscription.remove();
  }, [previewPlayer, metroPlayer]);

  const startPlayback = useCallback(
    async (uri: string, requestId: number, playbackRevision: number, playbackBpm: number) => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        const metroUri = await getMetronomeUri(playbackBpm);
        if (requestRef.current !== requestId) return;

        previewPlayer.replace({ uri });
        previewPlayer.loop = false;
        previewPlayer.volume = 1;

        metroPlayer.replace({ uri: metroUri });
        metroPlayer.loop = true;
        metroPlayer.volume = 1;

        try {
          await previewPlayer.seekTo(0);
        } catch {
          // Seek can fail if the player is not loaded yet; play still starts from 0.
        }
        try {
          await metroPlayer.seekTo(0);
        } catch {
          // Seek can fail if the player is not loaded yet; play still starts from 0.
        }
        if (requestRef.current !== requestId) return;

        playingRef.current = true;
        metroPlayer.play();
        previewPlayer.play();
        setState({ revision: playbackRevision, phase: 'playing', error: null });
      } catch (playbackError) {
        if (requestRef.current !== requestId) return;
        playingRef.current = false;
        try {
          previewPlayer.pause();
        } catch {
          // Ignore cleanup errors.
        }
        try {
          metroPlayer.pause();
        } catch {
          // Ignore cleanup errors.
        }
        setState({
          revision: playbackRevision,
          phase: 'error',
          error: getUserFacingError(playbackError, 'Could not play the phrase preview.'),
        });
      }
    },
    [previewPlayer, metroPlayer]
  );

  const test = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || playingRef.current || loadingRef.current) return;

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    playingRef.current = false;
    pausePlayers();

    const loaded = loadedRef.current;
    if (loaded) {
      await startPlayback(loaded.uri, requestId, draftRevision, bpm);
      return;
    }

    loadingRef.current = true;
    setState({ revision: draftRevision, phase: 'loading', error: null });

    try {
      const preview = await fetchPhrasePreview({ text: trimmed, bpm });
      if (requestRef.current !== requestId) return;

      const cacheKey = previewAudioCacheKey(preview.previewId);
      const uri = await materializePreviewAudio(cacheKey, preview.bytes, preview.contentType);
      if (requestRef.current !== requestId) {
        void releasePreviewAudio(cacheKey).catch(() => {
          // Request was invalidated while writing local preview audio.
        });
        return;
      }

      loadedRef.current = { cacheKey, uri };
      await startPlayback(uri, requestId, draftRevision, bpm);
    } catch (previewError) {
      if (requestRef.current !== requestId) return;
      setState({
        revision: draftRevision,
        phase: 'error',
        error: getPreviewErrorMessage(previewError),
      });
    } finally {
      if (requestRef.current === requestId) loadingRef.current = false;
    }
  }, [text, bpm, draftRevision, pausePlayers, startPlayback]);

  const stop = useCallback(() => {
    if (loadingRef.current) {
      requestRef.current += 1;
      loadingRef.current = false;
      setState((current) =>
        current.phase === 'loading' ? { ...current, phase: 'idle', error: null } : current
      );
      return;
    }

    if (!playingRef.current) return;
    playingRef.current = false;
    pausePlayers();
    setState((current) =>
      current.phase === 'playing' ? { ...current, phase: 'ready', error: null } : current
    );
  }, [pausePlayers]);

  const clear = useCallback(() => {
    requestRef.current += 1;
    loadingRef.current = false;
    playingRef.current = false;
    pausePlayers();
    releaseLoaded();
    setState({ revision: -1, phase: 'idle', error: null });
  }, [pausePlayers, releaseLoaded]);

  return {
    phase,
    error,
    test,
    stop,
    clear,
  };
}
