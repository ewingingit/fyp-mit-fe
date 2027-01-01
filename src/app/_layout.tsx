import '@tamagui/native/setup-safe-area';

import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { TamaguiProvider } from 'tamagui';

import { ROUTES } from '@/constants/routes';
import { APP_FONT_FAMILY, Colors, Fonts } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { CalibrationStatusProvider } from '@/features/calibration/calibration-status';
import { ThemeModeProvider, useThemeMode } from '@/features/theme/theme-context';
import { config } from '../../tamagui.config';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { mode, isDark, isReady } = useThemeMode();
  const theme = Colors[mode];
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || !isReady) return;

    SplashScreen.hide();

    const inAuthGroup = segments[0] === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace(ROUTES.login);
    } else if (user && inAuthGroup) {
      router.replace(ROUTES.therapy);
    }
  }, [user, isLoading, isReady, segments, router]);

  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: theme.background,
      card: theme.surface,
      text: theme.text,
      border: theme.border,
      primary: theme.primary,
      notification: theme.coral,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {isLoading || !isReady ? (
        <View style={{ flex: 1, backgroundColor: theme.background }} />
      ) : (
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: theme.surface },
            headerTintColor: theme.text,
            headerTitleStyle: { fontFamily: Fonts.sans, fontWeight: '700' },
            contentStyle: { backgroundColor: theme.background },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="session/[phraseId]" options={{ title: 'Therapy Session' }} />
          <Stack.Screen name="attempt/[attemptId]" options={{ title: 'Attempt Detail' }} />
        </Stack>
      )}
    </ThemeProvider>
  );
}

function RootLayoutContent() {
  const { mode } = useThemeMode();

  return (
    <TamaguiProvider config={config} defaultTheme={mode}>
      <AuthProvider>
        <CalibrationStatusProvider>
          <RootNavigator />
        </CalibrationStatusProvider>
      </AuthProvider>
    </TamaguiProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts([
    {
      fontFamily: APP_FONT_FAMILY,
      fontDefinitions: [
        {
          path: require('../../assets/fonts/Outfit-Variable.ttf'),
          weight: '100 900',
        },
      ],
    },
  ]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeModeProvider>
      <RootLayoutContent />
    </ThemeModeProvider>
  );
}
