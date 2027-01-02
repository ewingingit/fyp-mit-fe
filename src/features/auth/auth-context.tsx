import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/client';
import {
  fetchCurrentUser,
  fetchLoginSession,
  login as loginRequest,
  logout as logoutRequest,
  signup as signupRequest,
} from '@/api/auth';
import { updateProfile as updateProfileRequest } from '@/api/profile';
import { clearSession, getSessionSnapshot, loadStoredSession, saveSession, subscribeSession } from '@/api/token-store';
import type { AuthLoginInput, AuthSignupInput, UserProfile } from '@/api/types';
import { getUserFacingError } from '@/utils/errors';

export type SignUpOutcome = {
  signedIn: boolean;
  message?: string;
};

type AuthContextValue = {
  user: UserProfile | null;
  isLoading: boolean;
  signIn: (input: AuthLoginInput) => Promise<void>;
  signUp: (input: AuthSignupInput) => Promise<SignUpOutcome>;
  signOut: () => Promise<void>;
  updateProfile: (displayName: string | null) => Promise<UserProfile>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const activeUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const nextUserId = user?.user_id ?? null;
    const previousUserId = activeUserIdRef.current;
    if (previousUserId !== null && previousUserId !== nextUserId) {
      queryClient.clear();
    }
    activeUserIdRef.current = nextUserId;
  }, [queryClient, user?.user_id]);

  useEffect(() => {
    let cancelled = false;
    const unsubscribe = subscribeSession((next) => {
      if (!cancelled) setUser(next ? next.profile : null);
    });

    const hydrate = async () => {
      try {
        const stored = await loadStoredSession();
        if (cancelled) return;
        if (!stored) {
          setUser(null);
          return;
        }

        setUser(stored.profile);

        try {
          const fresh = await fetchCurrentUser();
          if (cancelled) return;
          setUser(fresh);
          const current = getSessionSnapshot();
          if (
            current &&
            current.profile.user_id === fresh.user_id &&
            (current.profile.role !== fresh.role || current.profile.email !== fresh.email)
          ) {
            await saveSession({ ...current, profile: fresh });
          }
        } catch {
          // An invalid/expired session clears itself after refresh fails. Other
          // errors (e.g. offline startup) keep the cached profile visible.
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void hydrate();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (input: AuthLoginInput) => {
    const profile = await loginRequest(input);
    setUser(profile);
  }, []);

  const signUp = useCallback(async (input: AuthSignupInput): Promise<SignUpOutcome> => {
    await signupRequest(input);
    try {
      const stored = await fetchLoginSession({ email: input.email, password: input.password });
      if (stored.profile.role !== input.role) {
        return {
          signedIn: false,
          message: `An account with this email already exists as a ${stored.profile.role}. Sign in with that account; changing the role here does not update an existing account.`,
        };
      }
      await saveSession(stored);
      setUser(stored.profile);
      return { signedIn: true };
    } catch (error) {
      const isCredentialRejection =
        error instanceof ApiError &&
        (error.semanticCode === 'INVALID_CREDENTIALS' || error.semanticCode === 'UNAUTHORIZED');
      return {
        signedIn: false,
        message: isCredentialRejection
          ? 'Sign-up was accepted, but automatic sign-in failed. If this is a new email, confirm it if required, then sign in. Otherwise, sign in with the existing password.'
          : getUserFacingError(error, 'Sign-up was accepted, but automatic sign-in failed. Please sign in.'),
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      await clearSession();
    } finally {
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (displayName: string | null) => {
    const updated = await updateProfileRequest(displayName);
    setUser(updated);
    const current = getSessionSnapshot();
    if (current) {
      await saveSession({ ...current, profile: updated });
    }
    return updated;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, signIn, signUp, signOut, updateProfile }),
    [user, isLoading, signIn, signUp, signOut, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
