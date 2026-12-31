/* eslint-disable react-hooks/immutability -- expo-audio players are imperative SharedObjects updated in place. */
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

import type { Phrase } from '@/api/types';
import { materializeAudioBytes } from '@/audio/local-audio';
import { getMetronomeUri } from '@/audio/metronome';
import { prepareReferenceSource } from '@/audio/reference-audio';
import { mixReferenceWithMetronome } from '@/audio/session-mix';
import { FADED_TRIALS } from '@/features/therapy/types';
import { getUserFacingError } from '@/utils/errors';

export type ClockSnapshot = {
  timeMs: number;
  loops: boolean;
  epoch: number;
};

function safeCachePart(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function useSessionAudio(phrase: Phrase | null) {
  const metroPlayer = useAudioPlayer(null, { updateInterval: 50 });
  const plainPlayer = useAudioPlayer(null, { updateInterval: 50 });
  const syncedPlayer = useAudioPlayer(null, { updateInterval: 50 });
  const fadePlayer0 = useAudioPlayer(null, { updateInterval: 50 });
  const fadePlayer1 = useAudioPlayer(null, { updateInterval: 50 });
  const fadePlayer2 = useAudioPlayer(null, { updateInterval: 50 });

  const phraseId = phrase?.id ?? null;
  const bpm = phrase?.bpm ?? null;
  const onsets = phrase?.syllable_onsets_ms ?? null;
  const readyRef = useRef(false);
  const preparePromiseRef = useRef<Promise<void> | null>(null);
  const loadedPhraseRef = useRef<string | null>(null);
  const clockPlayerRef = useRef<AudioPlayer | null>(null);
  const clockLoopsRef = useRef(false);
  const clockEpochRef = useRef(0);

  const prepareNow = useCallback(async (): Promise<void> => {
    if (!phrase || !phraseId || bpm === null) {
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
        const [metroUri, referenceSource] = await Promise.all([
          getMetronomeUri(bpm),
          prepareReferenceSource(phraseId),
        ]);
        if (loadedPhraseRef.current !== phraseId) return;

        const onsetsMs = onsets ?? [];
        const cacheBase = `session-${safeCachePart(phraseId)}-${Math.round(bpm)}`;
        const syncedBytes = mixReferenceWithMetronome(referenceSource.bytes, {
          onsetsMs,
          bpm,
          startGain: 1,
          endGain: 1,
        });
        const fadeBytes = FADED_TRIALS.map((trial) =>
          mixReferenceWithMetronome(referenceSource.bytes, {
            onsetsMs,
            bpm,
            startGain: trial.from,
            endGain: trial.to,
          })
        );
        const [syncedUri, fadeUri0, fadeUri1, fadeUri2] = await Promise.all([
          materializeAudioBytes(`${cacheBase}-synced.wav`, syncedBytes, 'audio/wav'),
          materializeAudioBytes(`${cacheBase}-fade-1.wav`, fadeBytes[0], 'audio/wav'),
          materializeAudioBytes(`${cacheBase}-fade-2.wav`, fadeBytes[1], 'audio/wav'),
          materializeAudioBytes(`${cacheBase}-fade-3.wav`, fadeBytes[2], 'audio/wav'),
        ]);
        if (loadedPhraseRef.current !== phraseId) return;

        metroPlayer.replace({ uri: metroUri });
        metroPlayer.loop = true;
        metroPlayer.volume = 1;

        plainPlayer.replace({ uri: referenceSource.uri });
        plainPlayer.loop = false;
        plainPlayer.volume = 1;

        syncedPlayer.replace({ uri: syncedUri });
        syncedPlayer.loop = false;
        syncedPlayer.volume = 1;

        fadePlayer0.replace({ uri: fadeUri0 });
        fadePlayer0.loop = false;
        fadePlayer0.volume = 1;

        fadePlayer1.replace({ uri: fadeUri1 });
        fadePlayer1.loop = false;
        fadePlayer1.volume = 1;

        fadePlayer2.replace({ uri: fadeUri2 });
        fadePlayer2.loop = false;
        fadePlayer2.volume = 1;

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
  }, [
    phrase,
    phraseId,
    bpm,
    onsets,
    metroPlayer,
    plainPlayer,
    syncedPlayer,
    fadePlayer0,
    fadePlayer1,
    fadePlayer2,
  ]);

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

  const pausePlayers = useCallback(() => {
    for (const player of [
      metroPlayer,
      plainPlayer,
      syncedPlayer,
      fadePlayer0,
      fadePlayer1,
      fadePlayer2,
    ]) {
      try {
        player.pause();
      } catch {
        // Player may already be released while the screen is leaving.
      }
    }
  }, [
    metroPlayer,
    plainPlayer,
    syncedPlayer,
    fadePlayer0,
    fadePlayer1,
    fadePlayer2,
  ]);

  const stopAll = useCallback(() => {
    pausePlayers();
    clockPlayerRef.current = null;
    clockLoopsRef.current = false;
    clockEpochRef.current += 1;
  }, [pausePlayers]);

  const setClock = useCallback((player: AudioPlayer, loops: boolean) => {
    clockPlayerRef.current = player;
    clockLoopsRef.current = loops;
    clockEpochRef.current += 1;
  }, []);

  const playMetronome = useCallback(
    async (volume = 1) => {
      metroPlayer.volume = volume;
      metroPlayer.loop = true;
      try {
        await metroPlayer.seekTo(0);
      } catch {
        // Seek can fail if the player is not loaded yet; play still starts from 0.
      }
      setClock(metroPlayer, true);
      try {
        metroPlayer.play();
      } catch {
        // Playback errors are surfaced when preparing audio or by the caller.
      }
    },
    [metroPlayer, setClock]
  );

  const playReference = useCallback(
    async (volume = 1) => {
      plainPlayer.volume = volume;
      plainPlayer.loop = false;
      try {
        await plainPlayer.seekTo(0);
      } catch {
        // Seek can fail if the player is not loaded yet; play still starts from 0.
      }
      clockPlayerRef.current = null;
      clockLoopsRef.current = false;
      clockEpochRef.current += 1;
      try {
        plainPlayer.play();
      } catch {
        // Playback errors are surfaced when preparing audio or by the caller.
      }
    },
    [plainPlayer]
  );

  const playSyncedReference = useCallback(async () => {
    syncedPlayer.volume = 1;
    syncedPlayer.loop = false;
    try {
      await syncedPlayer.seekTo(0);
    } catch {
      // Seek can fail if the player is not loaded yet; play still starts from 0.
    }
    setClock(syncedPlayer, false);
    try {
      syncedPlayer.play();
    } catch {
      // Playback errors are surfaced when preparing audio or by the caller.
    }
  }, [syncedPlayer, setClock]);

  const playFadedReference = useCallback(
    async (trialIndex: number) => {
      const player = trialIndex <= 0 ? fadePlayer0 : trialIndex === 1 ? fadePlayer1 : fadePlayer2;
      player.volume = 1;
      player.loop = false;
      try {
        await player.seekTo(0);
      } catch {
        // Seek can fail if the player is not loaded yet; play still starts from 0.
      }
      setClock(player, false);
      try {
        player.play();
      } catch {
        // Playback errors are surfaced when preparing audio or by the caller.
      }
    },
    [fadePlayer0, fadePlayer1, fadePlayer2, setClock]
  );

  const waitForReferenceEnd = useCallback(
    (shouldStop: () => boolean, timeoutMs: number) => {
      return new Promise<void>((resolve) => {
        const player = clockPlayerRef.current;
        let settled = false;
        let subscription: { remove: () => void } | null = null;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let poll: ReturnType<typeof setInterval> | null = null;

        const finish = () => {
          if (settled) return;
          settled = true;
          subscription?.remove();
          if (timer) clearTimeout(timer);
          if (poll) clearInterval(poll);
          resolve();
        };

        if (!player) {
          resolve();
          return;
        }

        subscription = player.addListener('playbackStatusUpdate', (status) => {
          if (status.didJustFinish) finish();
        });
        timer = setTimeout(finish, Math.max(1000, timeoutMs));
        poll = setInterval(() => {
          if (shouldStop()) finish();
        }, 100);
      });
    },
    []
  );

  const getClockSnapshot = useCallback((): ClockSnapshot | null => {
    const player = clockPlayerRef.current;
    if (!player) return null;
    try {
      return {
        timeMs: player.currentTime * 1000,
        loops: clockLoopsRef.current,
        epoch: clockEpochRef.current,
      };
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    readyRef.current = false;
    preparePromiseRef.current = null;
    loadedPhraseRef.current = phraseId;
    if (!phraseId || bpm === null) return;

    prepareNow().catch(() => {
      // The active step surfaces the error and offers a retry.
    });

    return () => {
      pausePlayers();
    };
  }, [phraseId, bpm, prepareNow, pausePlayers]);

  return {
    ensureReady,
    stopAll,
    playMetronome,
    playReference,
    playSyncedReference,
    playFadedReference,
    waitForReferenceEnd,
    getClockSnapshot,
  };
}
