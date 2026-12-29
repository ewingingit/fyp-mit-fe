import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { fetchCurrentUser, login as loginRequest, logout as logoutRequest, signup as signupRequest } from '@/api/auth';
import { clearSession, getSessionSnapshot, loadStoredSession, saveSession, subscribeSession } from '@/api/token-store';
import type { AuthLoginInput, AuthSignupInput, UserProfile } from '@/api/types';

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
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
      const profile = await loginRequest({ email: input.email, password: input.password });
      setUser(profile);
      return { signedIn: true };
    } catch {
      return {
        signedIn: false,
        message:
          'Your account was created. If email confirmation is required, confirm your email, then sign in.',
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

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, signIn, signUp, signOut }),
    [user, isLoading, signIn, signUp, signOut]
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
