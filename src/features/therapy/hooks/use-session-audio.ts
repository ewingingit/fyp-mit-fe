/* eslint-disable react-hooks/immutability -- expo-audio players are imperative SharedObjects updated in place. */
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

import type { Phrase } from '@/api/types';
import { getMetronomeUri } from '@/audio/metronome';
import { prepareReferenceAudio } from '@/audio/reference-audio';
import { getUserFacingError } from '@/utils/errors';

export function useSessionAudio(phrase: Phrase | null) {
  const refPlayer = useAudioPlayer(null, { updateInterval: 100 });
  const metroPlayer = useAudioPlayer(null, { updateInterval: 100 });
  const phraseId = phrase?.id ?? null;
  const bpm = phrase?.bpm ?? null;
  const readyRef = useRef(false);
  const preparePromiseRef = useRef<Promise<void> | null>(null);
  const loadedPhraseRef = useRef<string | null>(null);

  const prepareNow = useCallback(async (): Promise<void> => {
    if (!phraseId || bpm === null) {
      throw new Error('This phrase is not ready for audio.');
    }
    if (readyRef.current && loadedPhraseRef.current === phraseId) return;
    if (preparePromiseRef.current) return preparePromiseRef.current;

    if (loadedPhraseRef.current !== phraseId) {
      loadedPhraseRef.current = phraseId;
      readyRef.current = false;
    }

    const promise = (async () => {
      try {
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        const [metroUri, refUri] = await Promise.all([
          getMetronomeUri(bpm),
          prepareReferenceAudio(phraseId),
        ]);
        if (loadedPhraseRef.current !== phraseId) return;

        metroPlayer.replace({ uri: metroUri });
        metroPlayer.loop = true;
        metroPlayer.volume = 1;

        refPlayer.replace({ uri: refUri });
        refPlayer.loop = false;
        refPlayer.volume = 1;

        readyRef.current = true;
      } catch (error) {
        readyRef.current = false;
        throw new Error(getUserFacingError(error, 'Could not prepare session audio.'));
      }
    })();

    preparePromiseRef.current = promise;
    try {
      await promise;
    } finally {
      if (preparePromiseRef.current === promise) {
        preparePromiseRef.current = null;
      }
    }
  }, [phraseId, bpm, metroPlayer, refPlayer]);

  const ensureReady = useCallback(async () => {
    if (readyRef.current) return;
    if (preparePromiseRef.current) {
      try {
        await preparePromiseRef.current;
      } catch {
        // Retry once below so a transient failure is recoverable.
      }
    }
    if (readyRef.current) return;
    await prepareNow();
  }, [prepareNow]);

  const stopAll = useCallback(() => {
    try {
      metroPlayer.pause();
    } catch {
      // Player may already be released while the screen is leaving.
    }
    try {
      refPlayer.pause();
    } catch {
      // Player may already be released while the screen is leaving.
    }
  }, [metroPlayer, refPlayer]);

  const playMetronome = useCallback(
    async (volume = 1) => {
      metroPlayer.volume = volume;
      metroPlayer.loop = true;
      try {
        await metroPlayer.seekTo(0);
      } catch {
        // Seek can fail if the player is not loaded yet; play still starts from 0.
      }
      try {
        metroPlayer.play();
      } catch {
        // Playback errors are surfaced when preparing audio or by the caller.
      }
    },
    [metroPlayer]
  );

  const playReference = useCallback(
    async (volume = 1) => {
      refPlayer.volume = volume;
      refPlayer.loop = false;
      try {
        await refPlayer.seekTo(0);
      } catch {
        // Seek can fail if the player is not loaded yet; play still starts from 0.
      }
      try {
        refPlayer.play();
      } catch {
        // Playback errors are surfaced when preparing audio or by the caller.
      }
    },
    [refPlayer]
  );

  useEffect(() => {
    readyRef.current = false;
    preparePromiseRef.current = null;
    loadedPhraseRef.current = phraseId;
    if (!phraseId || bpm === null) return;

    prepareNow().catch(() => {
      // The active step surfaces the error and offers a retry.
    });

    return () => {
      try {
        metroPlayer.pause();
      } catch {
        // Ignore release errors during cleanup.
      }
      try {
        refPlayer.pause();
      } catch {
        // Ignore release errors during cleanup.
      }
    };
  }, [phraseId, bpm, prepareNow, metroPlayer, refPlayer]);

  return {
    ensureReady,
    stopAll,
    playMetronome,
    playReference,
  };
}
