import { ApiError, requestEnvelope } from '@/api/client';
import {
  clearSession,
  saveSession,
  storedSessionFromAuthResult,
  type StoredSession,
} from '@/api/token-store';
import type {
  AuthLoginInput,
  AuthResult,
  AuthSignupInput,
  AuthSignupResult,
  UserProfile,
} from '@/api/types';

const AUTH_REQUEST_TIMEOUT_MS = 20_000;

export async function fetchLoginSession(input: AuthLoginInput): Promise<StoredSession> {
  const result = await requestEnvelope<AuthResult>(
    '/api/v1/auth/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    AUTH_REQUEST_TIMEOUT_MS,
    { skipAuth: true }
  );

  const stored = storedSessionFromAuthResult(result);
  if (!stored) {
    throw new ApiError(500, 'The sign-in response was incomplete.', 'INVALID_RESPONSE');
  }

  return stored;
}

export async function login(input: AuthLoginInput): Promise<UserProfile> {
  const stored = await fetchLoginSession(input);
  await saveSession(stored);
  return stored.profile;
}

export async function signup(input: AuthSignupInput): Promise<AuthSignupResult> {
  const result = await requestEnvelope<AuthSignupResult>(
    '/api/v1/auth/signup',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    AUTH_REQUEST_TIMEOUT_MS,
    { skipAuth: true }
  );

  return result ?? { accepted: true };
}

export async function fetchCurrentUser(): Promise<UserProfile> {
  return requestEnvelope<UserProfile>(
    '/api/v1/auth/me',
    { method: 'GET' },
    AUTH_REQUEST_TIMEOUT_MS
  );
}

export async function logout(): Promise<void> {
  try {
    await requestEnvelope<null>('/api/v1/auth/logout', { method: 'POST' }, AUTH_REQUEST_TIMEOUT_MS);
  } finally {
    // Access tokens remain valid until expiry; always discard local tokens.
    await clearSession();
  }
}
