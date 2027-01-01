import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError } from '@/api/client';
import type { UserRole } from '@/api/types';
import { Screen } from '@/components/layout/screen';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useAuth } from '@/features/auth/auth-context';
import { AuthField } from '@/features/auth/components/auth-field';
import { RoleSelector } from '@/features/auth/components/role-selector';
import { useTheme } from '@/hooks/use-theme';
import { getUserFacingError } from '@/utils/errors';

type Mode = 'login' | 'signup';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.semanticCode === 'VALIDATION_ERROR') {
      return error.message;
    }
    if (error.semanticCode === 'INVALID_CREDENTIALS' || error.semanticCode === 'UNAUTHORIZED') {
      return error.message || 'Incorrect email or password. Please try again.';
    }
  }
  return getUserFacingError(error, 'Sign-in could not be completed. Please try again.');
}

export default function LoginScreen() {
  const theme = useTheme();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('patient');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const isSignup = mode === 'signup';

  const switchMode = (next: Mode) => {
    if (isSubmitting) return;
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const normalizedEmail = email.trim();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setInfo(null);
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setInfo(null);
      setError('Enter your password.');
      return;
    }
    if (isSignup && (password.length < 12 || password.length > 128)) {
      setInfo(null);
      setError('Password must be 12 to 128 characters.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setInfo(null);

    try {
      if (isSignup) {
        const outcome = await signUp({ email: normalizedEmail, password, role });
        if (!outcome.signedIn) {
          setMode('login');
          setInfo(outcome.message ?? 'Your account was created. Please sign in.');
        }
      } else {
        await signIn({ email: normalizedEmail, password });
      }
    } catch (submitError) {
      setError(getAuthErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          <ThemeToggle />
        </View>
        <View style={styles.brand}>
          <View style={[styles.brandIcon, { backgroundColor: theme.primarySoft }]}>
            <AppIcon
              name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
              size={32}
              color={theme.primary}
            />
          </View>
          <Text style={[styles.eyebrow, { color: theme.primary }]}>
            MELODIC INTONATION THERAPY
          </Text>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            MIT Therapy
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {isSignup
              ? 'Create an account to start your therapy journey.'
              : 'Sign in to continue your therapy sessions.'}
          </Text>
        </View>

        <View
          style={[
            styles.segment,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
          accessibilityRole="tablist"
        >
          {(['login', 'signup'] as const).map((option) => {
            const selected = mode === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityState={{ selected, disabled: isSubmitting }}
                disabled={isSubmitting}
                onPress={() => switchMode(option)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: selected ? theme.surface : 'transparent',
                  opacity: pressed ? 0.82 : 1,
                })}
              >
                <Text
                  style={{
                    color: selected ? theme.primary : theme.textSecondary,
                    fontSize: 14,
                    fontWeight: '800',
                  }}
                >
                  {option === 'login' ? 'Sign in' : 'Create account'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <View style={{ gap: 14 }}>
            <AuthField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              inputMode="email"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              editable={!isSubmitting}
              returnKeyType="next"
            />
            <AuthField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder={isSignup ? 'At least 12 characters' : 'Your password'}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              textContentType={isSignup ? 'newPassword' : 'password'}
              hint={isSignup ? 'Use 12 to 128 characters.' : undefined}
              editable={!isSubmitting}
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit();
              }}
            />
            {isSignup ? (
              <RoleSelector value={role} onChange={setRole} disabled={isSubmitting} />
            ) : null}
          </View>

          {error ? (
            <View
              style={[
                styles.banner,
                { backgroundColor: theme.coralSoft, borderColor: theme.coral },
              ]}
              accessibilityLiveRegion="polite"
            >
              <AppIcon
                name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
                size={20}
                color={theme.coral}
              />
              <Text style={[styles.bannerText, { color: theme.text }]}>{error}</Text>
            </View>
          ) : null}

          {info ? (
            <View
              style={[styles.banner, { backgroundColor: theme.sageSoft, borderColor: theme.sage }]}
              accessibilityLiveRegion="polite"
            >
              <AppIcon
                name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                size={20}
                color={theme.sage}
              />
              <Text style={[styles.bannerText, { color: theme.text }]}>{info}</Text>
            </View>
          ) : null}

          <View style={{ width: '100%' }}>
            <AppButton
              label={
                isSubmitting
                  ? isSignup
                    ? 'Creating account…'
                    : 'Signing in…'
                  : isSignup
                    ? 'Create account'
                    : 'Sign in'
              }
              accessibilityLabel={isSignup ? 'Create account' : 'Sign in'}
              disabled={isSubmitting}
              onPress={() => {
                void handleSubmit();
              }}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={{ color: theme.textSecondary, fontSize: 14 }}>
              {isSignup ? 'Already have an account?' : 'New to MIT Therapy?'}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              hitSlop={8}
              onPress={() => switchMode(isSignup ? 'login' : 'signup')}
            >
              <Text style={{ color: theme.primary, fontSize: 14, fontWeight: '800' }}>
                {isSignup ? 'Sign in' : 'Create an account'}
              </Text>
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.demoNote,
            { backgroundColor: theme.backgroundElement, borderColor: theme.border },
          ]}
        >
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 12,
              lineHeight: 18,
              textAlign: 'center',
            }}
          >
            Demo accounts seeded by the backend use its local demo password:
            {'\n'}
            patient.demo@example.test · clinician.demo@example.test
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: 18,
    paddingTop: 8,
  },
  topBar: {
    alignItems: 'flex-end',
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  brandIcon: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: {
    gap: 16,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  demoNote: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
});
