import { Platform } from 'react-native';

import type { ApiEnvelope } from '@/api/types';

const DEFAULT_TIMEOUT_MS = 15_000;

function resolveBaseUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  // Android emulators reach the host machine through 10.0.2.2. Physical devices
  // should set EXPO_PUBLIC_API_URL to the host LAN address instead.
  return Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';
}

const API_BASE_URL = resolveBaseUrl();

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

function buildApiUrl(path: string) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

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

export async function fetchApi(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(buildApiUrl(path), {
      ...init,
      signal: controller.signal,
    });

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
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const response = await fetchApi(path, init, timeoutMs);
  return parseJson<T>(response);
}

export async function requestEnvelope<T>(
  path: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<T> {
  const payload = await requestJson<ApiEnvelope<T>>(path, init, timeoutMs);
  if (!payload || typeof payload !== 'object' || !('data' in payload)) {
    throw new ApiError(500, 'Unexpected response from the server.', 'INVALID_RESPONSE');
  }
  return payload.data;
}
