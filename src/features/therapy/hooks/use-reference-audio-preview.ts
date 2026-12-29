import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';

import { prepareReferenceAudio } from '@/audio/reference-audio';
import { getUserFacingError } from '@/utils/errors';

type PreviewPhase = 'idle' | 'loading' | 'playing';

export function useReferenceAudioPreview() {
  const player = useAudioPlayer(null, { updateInterval: 200 });
  const [activePhraseId, setActivePhraseId] = useState<string | null>(null);
  const [phase, setPhase] = useState<PreviewPhase>('idle');
  const [error, setError] = useState<{ phraseId: string; message: string } | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    return () => {
      requestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) {
        setPhase('idle');
        setActivePhraseId(null);
      }
    });
    return () => subscription.remove();
  }, [player]);

  const toggle = async (phraseId: string) => {
    if (phase === 'playing' && activePhraseId === phraseId) {
      player.pause();
      try {
        await player.seekTo(0);
      } catch {
        // The player may already be released if the screen is leaving.
      }
      setPhase('idle');
      setActivePhraseId(null);
      return;
    }

    if (phase === 'loading' && activePhraseId === phraseId) return;

    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    if (phase === 'playing' || phase === 'loading') {
      player.pause();
    }

    setError(null);
    setActivePhraseId(phraseId);
    setPhase('loading');

    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const localUri = await prepareReferenceAudio(phraseId);
      if (requestRef.current !== requestId) return;

      player.replace({ uri: localUri });
      player.play();
      setPhase('playing');
    } catch (playbackError) {
      if (requestRef.current !== requestId) return;
      setPhase('idle');
      setActivePhraseId(null);
      setError({
        phraseId,
        message: getUserFacingError(playbackError, 'Could not play the reference audio.'),
      });
    }
  };

  return {
    toggle,
    playingPhraseId: phase === 'playing' ? activePhraseId : null,
    loadingPhraseId: phase === 'loading' ? activePhraseId : null,
    error,
  };
}
