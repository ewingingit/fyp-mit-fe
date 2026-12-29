import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type CalibrationBannerProps = {
  isCalibrated: boolean;
  source: 'prototype' | 'backend';
  onCalibrate: () => void;
};

export function CalibrationBanner({
  isCalibrated,
  source,
  onCalibrate,
}: CalibrationBannerProps) {
  const theme = useTheme();
  const accent = isCalibrated ? theme.sage : theme.coral;
  const tint = isCalibrated ? theme.sageSoft : theme.coralSoft;

  const title = isCalibrated
    ? source === 'prototype'
      ? 'Calibrated (prototype)'
      : 'Voice calibrated'
    : 'Calibrate to test and save';

  return (
    <View
      style={[styles.container, { backgroundColor: tint, borderColor: accent }]}
      accessibilityLiveRegion="polite"
    >
      <AppIcon
        name={
          isCalibrated
            ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
            : { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
        }
        size={18}
        color={accent}
      />

      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>

      {!isCalibrated ? (
        <Pressable
          onPress={onCalibrate}
          accessibilityRole="button"
          accessibilityLabel="Go to Calibration"
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: theme.primary }]}>Calibrate</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  title: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  action: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
