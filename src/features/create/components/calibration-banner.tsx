import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type CalibrationBannerProps = {
  isCalibrated: boolean;
  isLoading: boolean;
  hasError: boolean;
  onCalibrate: () => void;
  onRetry: () => void;
};

export function CalibrationBanner({
  isCalibrated,
  isLoading,
  hasError,
  onCalibrate,
  onRetry,
}: CalibrationBannerProps) {
  const theme = useTheme();
  const showCalibrated = isCalibrated && !isLoading && !hasError;
  const accent = isLoading ? theme.primary : showCalibrated ? theme.sage : theme.coral;
  const tint = isLoading ? theme.primarySoft : showCalibrated ? theme.sageSoft : theme.coralSoft;

  const title = isLoading
    ? 'Checking voice calibration…'
    : hasError
      ? 'Couldn’t check voice calibration'
      : showCalibrated
        ? 'Voice calibrated'
        : 'Calibrate to test and save';

  const actionLabel = hasError ? 'Retry' : 'Calibrate';
  const actionAccessibilityLabel = hasError
    ? 'Retry voice calibration check'
    : 'Go to Calibration';
  const showAction = !isLoading && !showCalibrated;

  return (
    <View
      style={[styles.container, { backgroundColor: tint, borderColor: accent }]}
      accessibilityLiveRegion="polite"
    >
      {isLoading ? (
        <ActivityIndicator size="small" color={accent} />
      ) : (
        <AppIcon
          name={
            showCalibrated
              ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
              : { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
          }
          size={18}
          color={accent}
        />
      )}

      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>

      {showAction ? (
        <Pressable
          onPress={hasError ? onRetry : onCalibrate}
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}
        >
          <Text style={[styles.actionText, { color: theme.primary }]}>{actionLabel}</Text>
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
    minWidth: 0,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  action: {
    minHeight: 44,
    minWidth: 44,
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
