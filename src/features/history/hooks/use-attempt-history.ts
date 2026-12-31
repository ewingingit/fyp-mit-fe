import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { getAttempt } from '@/api/attempts';
import type { AttemptResult } from '@/api/types';
import { useAuth } from '@/features/auth/auth-context';
import { findAvailableAttemptRecordings } from '@/features/history/history-recordings';
import {
  loadAttemptHistory,
  mergeAttemptSnapshots,
  type AttemptHistoryRecord,
} from '@/features/history/history-store';
import { getUserFacingError } from '@/utils/errors';

export type AttemptHistoryItem = AttemptHistoryRecord & {
  recordingAvailable: boolean;
};

type HistoryPhase = 'loading' | 'ready' | 'error';

type HistoryState = {
  userId: string | null;
  phase: HistoryPhase;
  items: AttemptHistoryItem[];
  loadError: string | null;
  refreshError: string | null;
  isRefreshing: boolean;
};

type RefreshOutcome = { attempt: AttemptResult } | { error: unknown };

const REFRESH_CONCURRENCY = 4;

function sortItems(items: AttemptHistoryItem[]): AttemptHistoryItem[] {
  return [...items].sort((a, b) => {
    const left = Date.parse(a.createdAt);
    const right = Date.parse(b.createdAt);
    const safeLeft = Number.isNaN(left) ? 0 : left;
    const safeRight = Number.isNaN(right) ? 0 : right;
    return safeRight - safeLeft;
  });
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await worker(items[index]);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export function useAttemptHistory() {
  const { user } = useAuth();
  const userId = user?.user_id ?? null;
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<HistoryState>({
    userId: null,
    phase: 'loading',
    items: [],
    loadError: null,
    refreshError: null,
    isRefreshing: false,
  });
  const requestRef = useRef(0);

  useFocusEffect(
    useCallback(() => {
      // reloadKey re-runs this focus effect when the user taps Refresh.
      void reloadKey;

      if (!userId) {
        setState({
          userId: null,
          phase: 'ready',
          items: [],
          loadError: null,
          refreshError: null,
          isRefreshing: false,
        });
        return;
      }

      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      let cancelled = false;

      const run = async () => {
        setState((current) => {
          if (current.userId === userId && current.phase === 'ready') {
            return { ...current, isRefreshing: true, refreshError: null, loadError: null };
          }
          return {
            userId,
            phase: 'loading',
            items: [],
            loadError: null,
            refreshError: null,
            isRefreshing: true,
          };
        });

        let records: AttemptHistoryRecord[];
        try {
          records = await loadAttemptHistory(userId);
        } catch (error) {
          if (cancelled || requestRef.current !== requestId) return;
          setState({
            userId,
            phase: 'error',
            items: [],
            loadError: getUserFacingError(error, 'Could not load attempt history.'),
            refreshError: null,
            isRefreshing: false,
          });
          return;
        }
        if (cancelled || requestRef.current !== requestId) return;

        if (records.length === 0) {
          setState({
            userId,
            phase: 'ready',
            items: [],
            loadError: null,
            refreshError: null,
            isRefreshing: false,
          });
          return;
        }

        const available = await findAvailableAttemptRecordings(
          records.map((record) => ({
            id: record.id,
            localRecordingUri: record.localRecordingUri,
          }))
        );
        if (cancelled || requestRef.current !== requestId) return;

        const initialItems = records.map<AttemptHistoryItem>((record) => ({
          ...record,
          recordingAvailable: available.has(record.id),
        }));
        setState({
          userId,
          phase: 'ready',
          items: initialItems,
          loadError: null,
          refreshError: null,
          isRefreshing: true,
        });

        const outcomes = await mapWithConcurrency<AttemptHistoryRecord, RefreshOutcome>(
          records,
          REFRESH_CONCURRENCY,
          async (record) => {
            try {
              return { attempt: await getAttempt(record.id) };
            } catch (error) {
              return { error };
            }
          }
        );
        if (cancelled || requestRef.current !== requestId) return;

        const refreshedAttempts: AttemptResult[] = [];
        let failureCount = 0;
        let firstError: unknown = null;
        for (const outcome of outcomes) {
          if ('attempt' in outcome) {
            refreshedAttempts.push(outcome.attempt);
          } else {
            failureCount += 1;
            if (firstError === null) firstError = outcome.error;
          }
        }

        if (refreshedAttempts.length > 0) {
          try {
            await mergeAttemptSnapshots(refreshedAttempts);
          } catch {
            // Fresh attempt data still renders below; cache refresh is best effort.
          }
        }
        if (cancelled || requestRef.current !== requestId) return;

        const freshById = new Map(
          refreshedAttempts.map((attempt) => [attempt.id, attempt])
        );
        const nextItems = sortItems(
          initialItems.map((item) => {
            const fresh = freshById.get(item.id);
            if (!fresh) return item;
            return {
              ...item,
              attempt: fresh,
              createdAt: fresh.created_at || item.createdAt,
            };
          })
        );

        let refreshError: string | null = null;
        if (failureCount > 0) {
          const failureSummary =
            failureCount === 1
              ? '1 attempt status could not be refreshed.'
              : `${failureCount} attempt statuses could not be refreshed.`;
          refreshError = `${failureSummary} ${getUserFacingError(
            firstError,
            'Check your connection and try again.'
          )} Showing saved details from this device.`;
        }

        setState({
          userId,
          phase: 'ready',
          items: nextItems,
          loadError: null,
          refreshError,
          isRefreshing: false,
        });
      };

      void run();

      return () => {
        cancelled = true;
        requestRef.current += 1;
      };
    }, [userId, reloadKey])
  );

  const refresh = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const activeState = !userId
    ? {
        userId: null,
        phase: 'ready' as HistoryPhase,
        items: [] as AttemptHistoryItem[],
        loadError: null,
        refreshError: null,
        isRefreshing: false,
      }
    : state.userId === userId
      ? state
      : {
          userId,
          phase: 'loading' as HistoryPhase,
          items: [] as AttemptHistoryItem[],
          loadError: null,
          refreshError: null,
          isRefreshing: false,
        };

  return {
    items: activeState.items,
    phase: activeState.phase,
    loadError: activeState.loadError,
    refreshError: activeState.refreshError,
    isRefreshing: activeState.isRefreshing,
    refresh,
  };
}
