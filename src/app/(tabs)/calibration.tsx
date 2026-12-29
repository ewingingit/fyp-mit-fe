import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { CalibrationCaptureCard } from '@/features/calibration/components/calibration-capture-card';
import { CalibrationStatusCard } from '@/features/calibration/components/calibration-status-card';
import { useVoiceCalibration } from '@/features/calibration/hooks/use-voice-calibration';
import { useCalibrationStatus } from '@/features/calibration/calibration-status';
import { useTheme } from '@/hooks/use-theme';

export default function CalibrationScreen() {
  const theme = useTheme();
  const status = useCalibrationStatus();
  const { refresh, setCalibration } = status;
  const calibration = useVoiceCalibration({ onCalibrationCreated: setCalibration });
  const { cancel, start } = calibration;

  useFocusEffect(
    useCallback(() => {
      return () => {
        void cancel();
      };
    }, [cancel])
  );

  const handleOpenSettings = () => {
    Linking.openSettings().catch(() => {
      // Device settings cannot be opened on this platform.
    });
  };

  return (
    <Screen>
      <View style={styles.content}>
        <ScreenHeader
          title="Calibration"
          subtitle="Check your microphone and hold a steady, comfortable ‘ah’."
        />

        <CalibrationStatusCard status={status} onRetry={refresh} />

        <Text
          accessibilityRole="header"
          style={[styles.instruction, { color: theme.text }]}
        >
          Hold an ‘ahhhhhhhh’ for at least 5 seconds at your most comfortable voice.
        </Text>

        <CalibrationCaptureCard
          phase={calibration.phase}
          soundPresenceMs={calibration.soundPresenceMs}
          sustainedMs={calibration.sustainedMs}
          error={calibration.error}
          onStart={() => {
            void start();
          }}
          onCancel={() => {
            void cancel();
          }}
          onOpenSettings={handleOpenSettings}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: 16,
  },
  instruction: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
