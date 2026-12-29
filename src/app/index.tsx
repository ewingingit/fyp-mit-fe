import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Text, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { AppButton } from '@/components/ui/app-button';
import { AppIcon } from '@/components/ui/icon';
import { FIRST_LAUNCH_KEY, ROUTES } from '@/constants/routes';
import { useTheme } from '@/hooks/use-theme';

export default function WelcomeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const [isChecking, setIsChecking] = useState(true);
  const [hasSeenWelcome, setHasSeenWelcome] = useState(false);

  // Start visible so a slow accessibility query can never hide the Start button.
  const [fade] = useState(() => new Animated.Value(1));
  const [lift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let mounted = true;

    AsyncStorage.getItem(FIRST_LAUNCH_KEY)
      .then((value) => {
        if (mounted) setHasSeenWelcome(value === 'true');
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsChecking(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const showWelcome = !isChecking && !hasSeenWelcome;

  useEffect(() => {
    if (!showWelcome) return;

    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reducedMotion) => {
        if (cancelled || reducedMotion) return;

        fade.setValue(0.85);
        lift.setValue(10);
        Animated.parallel([
          Animated.timing(fade, {
            toValue: 1,
            duration: 500,
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.timing(lift, {
            toValue: 0,
            duration: 500,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ]).start();
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [showWelcome, fade, lift]);

  if (isChecking) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  if (hasSeenWelcome) {
    return <Redirect href={ROUTES.therapy} />;
  }

  const handleStart = () => {
    AsyncStorage.setItem(FIRST_LAUNCH_KEY, 'true').catch(() => {});
    router.replace(ROUTES.therapy);
  };

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <Animated.View
        style={{
          flex: 1,
          opacity: fade,
          transform: [{ translateY: lift }],
          justifyContent: 'center',
          alignItems: 'center',
          gap: 22,
          paddingVertical: 16,
        }}
      >
        <View
          style={{
            width: 88,
            height: 88,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 999,
            backgroundColor: theme.primarySoft,
          }}
        >
          <AppIcon
            name={{ ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' }}
            size={40}
            color={theme.primary}
          />
        </View>

        <View style={{ alignItems: 'center', gap: 10 }}>
          <Text
            style={{
              color: theme.primary,
              fontSize: 12,
              fontWeight: '700',
              letterSpacing: 1.6,
              textAlign: 'center',
            }}
          >
            MELODIC INTONATION THERAPY
          </Text>
          <Text
            accessibilityRole="header"
            style={{
              color: theme.text,
              fontSize: 34,
              lineHeight: 40,
              fontWeight: '700',
              letterSpacing: -0.6,
              textAlign: 'center',
            }}
          >
            MIT Therapy
          </Text>
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 16,
              lineHeight: 24,
              textAlign: 'center',
            }}
          >
            A calm space for paced, intoned speech practice.
          </Text>
        </View>

        <AppButton
          label="Start"
          onPress={handleStart}
          accessibilityLabel="Start using MIT Therapy"
        />
      </Animated.View>
    </Screen>
  );
}
