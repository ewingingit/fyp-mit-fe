import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import { ApiError } from '@/api/client';
import { createPhrase } from '@/api/phrases';
import { queryKeys } from '@/api/query-keys';
import type { Phrase } from '@/api/types';
import { useCalibrationStatus } from '@/features/calibration/calibration-status';
import {
  analyzePhraseDraft,
  DEFAULT_BPM,
  MAX_BPM,
  MIN_BPM,
  type PhraseDraftAnalysis,
} from '@/features/create/phrase-draft';
import { getUserFacingError } from '@/utils/errors';

export type PhraseDraftStatus = 'empty' | 'invalid' | 'saved' | 'unsaved' | 'unsaved-changes';

export type SavedPhraseVersion = {
  key: string;
  phrase: Phrase;
};

function draftKeyFor(normalizedText: string, bpm: number): string {
  return JSON.stringify([normalizedText, bpm]);
}

function getPhraseSaveErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.semanticCode) {
      case 'SYNTHESIS_UNAVAILABLE':
        return 'The phrase audio service is temporarily unavailable. Try again in a moment.';
      case 'SYNTHESIS_FAILED':
        return 'The intoned audio could not be generated. Try again.';
      case 'DATABASE_INSERT_FAILED':
        return 'The server could not save the phrase. Try again.';
      case 'SUPABASE_UNAVAILABLE':
        return 'The phrase service is temporarily unavailable. Try again in a moment.';
      case 'INVALID_PHRASE':
        return (
          error.message ||
          'The server could not accept this sentence. Check the text and tempo, then try again.'
        );
      case 'VALIDATION_ERROR':
        return 'The server could not accept this sentence or tempo. Check the text and BPM, then try again.';
      default:
        break;
    }
  }

  return getUserFacingError(error, 'Could not save the phrase. Please try again.');
}

function resolveDraftStatus(args: {
  hasText: boolean;
  analysis: PhraseDraftAnalysis;
  isSavedCurrent: boolean;
  hasSavedVersion: boolean;
}): PhraseDraftStatus {
  if (!args.hasText) return 'empty';
  if (!args.analysis.isValid) return 'invalid';
  if (args.isSavedCurrent) return 'saved';
  return args.hasSavedVersion ? 'unsaved-changes' : 'unsaved';
}

export function usePhraseDraft() {
  const queryClient = useQueryClient();
  const { isCalibrated } = useCalibrationStatus();
  const [text, setTextState] = useState('');
  const [bpm, setBpmState] = useState(DEFAULT_BPM);
  const [draftRevision, setDraftRevision] = useState(0);
  const [savedVersion, setSavedVersion] = useState<SavedPhraseVersion | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const savingRef = useRef(false);
  const mountedRef = useRef(true);

  const { mutateAsync: createPhraseAsync, isPending: isSaving } = useMutation({
    mutationFn: createPhrase,
    onSuccess: (phrase) => {
      queryClient.setQueryData<Phrase[]>(queryKeys.phrases, (current) => {
        if (!current || current.some((item) => item.id === phrase.id)) return current;
        return [phrase, ...current];
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.phrases });
    },
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const analysis = useMemo(() => analyzePhraseDraft(text), [text]);
  const draftKey = draftKeyFor(analysis.normalizedText, bpm);
  const hasText = text.trim().length > 0;
  const isSavedCurrent = Boolean(savedVersion && analysis.isValid && savedVersion.key === draftKey);

  const status = resolveDraftStatus({
    hasText,
    analysis,
    isSavedCurrent,
    hasSavedVersion: savedVersion !== null,
  });

  const updateText = (next: string) => {
    if (savingRef.current) return;
    setTextState(next);
    setDraftRevision((value) => value + 1);
    setSaveError(null);
  };

  const updateBpm = (next: number) => {
    if (savingRef.current || next === bpm) return;
    if (!Number.isInteger(next) || next < MIN_BPM || next > MAX_BPM) return;
    setBpmState(next);
    setDraftRevision((value) => value + 1);
    setSaveError(null);
  };

  const discard = () => {
    if (savingRef.current) return;
    setTextState('');
    setBpmState(DEFAULT_BPM);
    setSavedVersion(null);
    setSaveError(null);
    setDraftRevision((value) => value + 1);
  };

  const save = async () => {
    if (savingRef.current) return;
    if (!analysis.isValid || !isCalibrated || isSavedCurrent) return;

    savingRef.current = true;
    setSaveError(null);

    const snapshotKey = draftKey;
    const snapshotText = analysis.normalizedText;

    try {
      const phrase = await createPhraseAsync({ text: snapshotText, bpm });
      if (!mountedRef.current) return;
      setSavedVersion({ key: snapshotKey, phrase });
    } catch (error) {
      if (!mountedRef.current) return;
      setSaveError(getPhraseSaveErrorMessage(error));
    } finally {
      savingRef.current = false;
    }
  };

  const canTest = analysis.isValid && isCalibrated && !isSaving;
  const canSave = canTest && !isSavedCurrent;
  const hasDraftContent = text.length > 0 || bpm !== DEFAULT_BPM || savedVersion !== null;

  return {
    text,
    bpm,
    draftRevision,
    analysis,
    status,
    hasText,
    hasDraftContent,
    savedPhrase: isSavedCurrent ? savedVersion?.phrase ?? null : null,
    hasSavedVersion: savedVersion !== null,
    isSavedCurrent,
    isSaving,
    saveError,
    isCalibrated,
    canTest,
    canSave,
    updateText,
    updateBpm,
    discard,
    save,
  };
}
