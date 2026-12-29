import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/icon';
import type { CalibrationStatus } from '@/features/calibration/calibration-status';
import { useTheme } from '@/hooks/use-theme';

type CalibrationStatusCardProps = {
  status: CalibrationStatus;
  onRetry: () => void;
};

export function CalibrationStatusCard({ status, onRetry }: CalibrationStatusCardProps) {
  const theme = useTheme();
  const { isCalibrated, isLoading, error } = status;
  const hasError = Boolean(error);
  const showCalibrated = isCalibrated && !hasError && !isLoading;

  const accent = isLoading ? theme.primary : showCalibrated ? theme.sage : theme.coral;
  const tint = isLoading ? theme.primarySoft : showCalibrated ? theme.sageSoft : theme.coralSoft;

  const title = isLoading
    ? 'Checking voice calibration'
    : hasError
      ? 'Couldn’t check voice calibration'
      : showCalibrated
        ? 'Voice calibrated'
        : 'Voice not calibrated';

  const body = isLoading
    ? 'Looking for an existing calibration recording on your account.'
    : hasError
      ? (error ?? 'Could not check your voice calibration. Please try again.')
      : showCalibrated
        ? 'A saved calibration recording exists for your account.'
        : 'Record a steady ‘ah’ below to create your calibration. Therapy recording and saving a sentence stay locked until it exists.';

  return (
    <View
      style={[styles.container, { backgroundColor: tint, borderColor: accent }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.iconSlot}>
        {isLoading ? (
          <ActivityIndicator size="small" color={accent} />
        ) : (
          <AppIcon
            name={
              showCalibrated
                ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                : { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
            }
            size={22}
            color={accent}
          />
        )}
      </View>

      <View style={styles.copy}>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.body, { color: theme.text }]}>{body}</Text>

        {hasError && !isLoading ? (
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Retry voice calibration check"
            style={({ pressed }) => [
              styles.retry,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '800' }}>Try again</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  iconSlot: {
    minHeight: 22,
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
  },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
  },
});
