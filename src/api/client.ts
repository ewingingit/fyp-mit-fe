import { buildApiUrl } from '@/api/config';
import {
  clearSession,
  getStoredSession,
  saveSession,
  storedSessionFromAuthResult,
} from '@/api/token-store';
import type { ApiEnvelope, AuthResult } from '@/api/types';

const DEFAULT_TIMEOUT_MS = 15_000;
const REFRESH_TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  readonly status: number;
  readonly semanticCode?: string;

  constructor(status: number, message: string, semanticCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.semanticCode = semanticCode;
  }
}

export type RequestOptions = {
  /** Skip attaching credentials and do not attempt token refresh (auth routes). */
  skipAuth?: boolean;
};

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let message = 'The request could not be completed.';
  let semanticCode: string | undefined;

  try {
    const body = (await response.json()) as { message?: unknown } | null;
    if (body && typeof body.message === 'string' && body.message.trim()) {
      const rawMessage = body.message.trim();
      const match = /^([A-Z0-9_]+):\s?(.*)$/s.exec(rawMessage);
      if (match) {
        semanticCode = match[1];
        message = match[2] || rawMessage;
      } else {
        message = rawMessage;
      }
    }
  } catch {
    // Non-JSON error bodies fall back to the generic message above.
  }

  return new ApiError(response.status, message, semanticCode);
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  const current = await getStoredSession();
  if (!current?.refreshToken) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
      try {
        const response = await fetch(buildApiUrl('/api/v1/auth/refresh'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: current.refreshToken }),
          signal: controller.signal,
        });
        if (!response.ok) return false;
        const payload = (await response.json()) as ApiEnvelope<AuthResult>;
        const next = storedSessionFromAuthResult(payload?.data, current.profile);
        if (!next) return false;
        await saveSession(next);
        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timeout);
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function performFetch(
  path: string,
  init: RequestInit,
  timeoutMs: number,
  options: RequestOptions,
  isRetry: boolean
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;

  try {
    const headers = new Headers(init.headers ?? undefined);
    if (!options.skipAuth) {
      const session = await getStoredSession();
      if (session?.accessToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${session.accessToken}`);
      }
    }

    response = await fetch(buildApiUrl(path), {
      ...init,
      headers,
      signal: controller.signal,
    });

    if (response.status === 401 && !options.skipAuth && !isRetry) {
      clearTimeout(timeout);
      const refreshed = await refreshAccessToken();
      if (refreshed) {
        return performFetch(path, init, timeoutMs, options, true);
      }
      await clearSession();
      throw await parseErrorResponse(response);
    }

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    return response;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const isAbort =
      error instanceof Error && (error.name === 'AbortError' || error.message.includes('aborted'));
    if (isAbort) {
      throw new ApiError(0, 'The request timed out. Please try again.', 'TIMEOUT');
    }

    throw new ApiError(
      0,
      'Could not reach the server. Check your connection and try again.',
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchApi(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  options: RequestOptions = {}
): Promise<Response> {
  return performFetch(path, init, timeoutMs, options, false);
}

async function parseJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(response.status, 'Unexpected response from the server.', 'INVALID_RESPONSE');
  }
}

export async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  options: RequestOptions = {}
): Promise<T> {
  const response = await fetchApi(path, init, timeoutMs, options);
  return parseJson<T>(response);
}

export async function requestEnvelope<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
  options: RequestOptions = {}
): Promise<T> {
  const payload = await requestJson<ApiEnvelope<T>>(path, init, timeoutMs, options);
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new ApiError(500, 'Unexpected response from the server.', 'INVALID_RESPONSE');
  }
  return payload.data;
}
