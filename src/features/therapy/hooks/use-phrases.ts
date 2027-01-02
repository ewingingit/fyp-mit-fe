import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { listPhrases } from '@/api/phrases';
import { queryKeys } from '@/api/query-keys';
import type { Phrase } from '@/api/types';

const PHRASES_STALE_TIME_MS = 60_000;

export function usePhrases() {
  return useQuery({
    queryKey: queryKeys.phrases,
    queryFn: listPhrases,
    staleTime: PHRASES_STALE_TIME_MS,
  });
}

export function usePhrase(phraseId: string | undefined) {
  const selectPhrase = useCallback(
    (phrases: Phrase[]) => phrases.find((phrase) => phrase.id === phraseId) ?? null,
    [phraseId]
  );

  return useQuery({
    queryKey: queryKeys.phrases,
    queryFn: listPhrases,
    enabled: Boolean(phraseId),
    staleTime: PHRASES_STALE_TIME_MS,
    select: selectPhrase,
  });
}
