import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getAttempt, overrideAttempt as overrideAttemptRequest } from '@/api/attempts';
import { queryKeys } from '@/api/query-keys';
import type { AttemptResult } from '@/api/types';
import {
  ATTEMPT_POLL_TIMEOUT_MS,
  getAttemptPollIntervalMs,
  isTerminalAttempt,
} from '@/features/attempts/poll-attempt';
import { getUserFacingError } from '@/utils/errors';

export type AttemptDetailPhase = 'loading' | 'ready' | 'error';

export function useAttemptDetail(attemptId: string | undefined) {
  const queryClient = useQueryClient();
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const [pollRun, setPollRun] = useState(0);
  const startedAtRef = useRef(0);
  const pollKey = `${attemptId ?? ''}:${pollRun}`;
  const timedOut = timedOutKey === pollKey;

  useEffect(() => {
    startedAtRef.current = Date.now();
  }, [attemptId, pollRun]);

  const { data: queryData, error: queryError, isError } = useQuery({
    queryKey: queryKeys.attempt(attemptId ?? ''),
    queryFn: () => {
      if (!attemptId) throw new Error('No attempt selected.');
      return getAttempt(attemptId);
    },
    enabled: Boolean(attemptId),
    staleTime: 0,
    refetchInterval: (query) => {
      if (timedOut || query.state.status === 'error') return false;

      const attempt = query.state.data;
      if (!attempt || isTerminalAttempt(attempt) || attempt.overridden) return false;
      if (Date.now() >= startedAtRef.current + ATTEMPT_POLL_TIMEOUT_MS) return false;

      return getAttemptPollIntervalMs(Math.max(0, query.state.dataUpdateCount - 1));
    },
  });

  const attempt = attemptId ? queryData : undefined;
  const isPolling =
    Boolean(attempt && !isTerminalAttempt(attempt) && !attempt.overridden && !isError) &&
    !timedOut;

  useEffect(() => {
    if (!isPolling || !attemptId) return;

    const remaining = startedAtRef.current + ATTEMPT_POLL_TIMEOUT_MS - Date.now();
    const timeout = setTimeout(
      () => {
        setTimedOutKey(pollKey);
      },
      Math.max(0, remaining)
    );

    return () => {
      clearTimeout(timeout);
    };
  }, [attemptId, isPolling, pollKey]);

  const reload = useCallback(() => {
    if (!attemptId) return;

    setPollRun((value) => value + 1);
    void queryClient.resetQueries({
      queryKey: queryKeys.attempt(attemptId),
      exact: true,
    });
  }, [attemptId, queryClient]);

  const { mutateAsync: overrideAttempt, isPending: isOverriding } = useMutation({
    mutationFn: (id: string) => overrideAttemptRequest(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({
        queryKey: queryKeys.attempt(id),
        exact: true,
      });
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<AttemptResult>(queryKeys.attempt(updated.id), updated);
    },
  });

  const phase: AttemptDetailPhase = !attemptId
    ? 'loading'
    : attempt
      ? 'ready'
      : isError
        ? 'error'
        : 'loading';
  const loadError =
    !attempt && isError
      ? getUserFacingError(queryError, 'Could not load this attempt.')
      : null;
  const pollError = attempt
    ? timedOut
      ? 'Scoring is taking longer than expected.'
      : isError
        ? getUserFacingError(queryError, 'Could not refresh the scoring status.')
        : null
    : null;

  return {
    attempt,
    phase,
    loadError,
    pollError,
    reload,
    overrideAttempt,
    isOverriding,
  };
}
