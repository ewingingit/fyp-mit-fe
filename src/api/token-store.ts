import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthResult, UserProfile } from '@/api/types';

export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  profile: UserProfile;
  expiresAt: number | null;
};

const SESSION_STORAGE_KEY = 'mit.auth.session.v1';

type SessionListener = (session: StoredSession | null) => void;

let session: StoredSession | null = null;
let hydrated = false;
let hydrationPromise: Promise<StoredSession | null> | null = null;
const listeners = new Set<SessionListener>();

function isValidSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StoredSession>;
  return (
    typeof candidate.accessToken === 'string' &&
    candidate.accessToken.length > 0 &&
    typeof candidate.refreshToken === 'string' &&
    candidate.refreshToken.length > 0 &&
    !!candidate.profile &&
    typeof candidate.profile === 'object' &&
    typeof candidate.profile.user_id === 'string' &&
    typeof candidate.profile.email === 'string' &&
    (candidate.profile.role === 'patient' || candidate.profile.role === 'clinician')
  );
}

async function readStoredRaw(): Promise<string | null> {
  if (Platform.OS === 'web') {
    // SecureStore is native-only; the web build keeps tokens in AsyncStorage.
    return AsyncStorage.getItem(SESSION_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(SESSION_STORAGE_KEY);
}

async function writeStoredRaw(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(SESSION_STORAGE_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SESSION_STORAGE_KEY, value);
}

async function deleteStoredRaw(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
}

function emit() {
  for (const listener of listeners) {
    listener(session);
  }
}

export function subscribeSession(listener: SessionListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSessionSnapshot(): StoredSession | null {
  return session;
}

export function loadStoredSession(): Promise<StoredSession | null> {
  if (hydrated) return Promise.resolve(session);
  if (!hydrationPromise) {
    hydrationPromise = (async () => {
      try {
        const raw = await readStoredRaw();
        if (raw) {
          const parsed: unknown = JSON.parse(raw);
          session = isValidSession(parsed) ? parsed : null;
        } else {
          session = null;
        }
      } catch {
        session = null;
      } finally {
        hydrated = true;
        emit();
      }
      return session;
    })();
  }
  return hydrationPromise;
}

export async function getStoredSession(): Promise<StoredSession | null> {
  if (!hydrated) return loadStoredSession();
  return session;
}

export async function saveSession(next: StoredSession): Promise<void> {
  session = next;
  hydrated = true;
  emit();
  try {
    await writeStoredRaw(JSON.stringify(next));
  } catch {
    // The in-memory session stays usable for this run even if persistence fails.
  }
}

export async function clearSession(): Promise<void> {
  session = null;
  hydrated = true;
  emit();
  try {
    await deleteStoredRaw();
  } catch {
    // Nothing else to clear locally; callers discard the in-memory session.
  }
}

export function storedSessionFromAuthResult(result: AuthResult, fallbackProfile?: UserProfile): StoredSession | null {
  if (!result || !result.access_token || !result.refresh_token) return null;
  const profile = result.profile ?? fallbackProfile;
  if (!profile) return null;
  return {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    profile,
    expiresAt: result.expires_at ?? null,
  };
}
