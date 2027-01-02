import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/client';

const MAX_QUERY_RETRIES = 1;

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;

  if (error instanceof ApiError) {
    // Retry only transient network, timeout, and server failures.
    return error.status === 0 || error.status >= 500;
  }

  return false;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: shouldRetryQuery,
      // Local history is the only offline-first store; remote failures should
      // surface immediately instead of hanging in a paused state.
      networkMode: 'always',
    },
    mutations: {
      retry: false,
      networkMode: 'always',
    },
  },
});
