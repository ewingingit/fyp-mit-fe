import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import type { CalibrationPhase } from '@/features/calibration/hooks/use-voice-calibration';
import { useTheme } from '@/hooks/use-theme';

const RING_SIZE = 208;
const RING_STROKE = 8;
const BUTTON_SIZE = 164;
const RING_CENTER = RING_SIZE / 2;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

type CalibrationMicButtonProps = {
  phase: CalibrationPhase;
  progress: number;
  onPress: () => void;
};

export function CalibrationMicButton({
  phase,
  progress,
  onPress,
}: CalibrationMicButtonProps) {
  const theme = useTheme();
  const isBusy =
    phase === 'requesting_permission' ||
    phase === 'listening' ||
    phase === 'calibrating' ||
    phase === 'saving';
  const isSuccess = phase === 'success';
  const isError = phase === 'error';
  const isSaving = phase === 'saving';
  const disabled = isBusy || isSuccess;
  const clampedProgress = Math.max(0, Math.min(1, progress));

  const ringAccent =
    isSuccess || phase === 'calibrating'
      ? theme.sage
      : isError
        ? theme.coral
        : theme.primary;

  const buttonBackground =
    phase === 'requesting_permission' || isSaving
      ? theme.primarySoft
      : isSuccess
        ? theme.sage
        : isError
          ? theme.coralSoft
          : theme.primary;
  const buttonBorder = isError ? theme.coral : 'transparent';
  const contentColor =
    phase === 'requesting_permission' || isSaving
      ? theme.primary
      : isSuccess
        ? theme.primaryText
        : isError
          ? theme.text
          : theme.primaryText;
  const iconColor = isError ? theme.coral : contentColor;

  const visibleLabel =
    phase === 'idle'
      ? 'Start recording'
      : phase === 'requesting_permission'
        ? 'Requesting…'
        : phase === 'listening'
          ? 'Listening…'
          : phase === 'calibrating'
            ? 'Hold steady'
            : isSaving
              ? 'Saving…'
              : isSuccess
                ? 'Complete'
                : 'Try again';

  const accessibilityLabel =
    phase === 'idle'
      ? 'Start recording'
      : phase === 'requesting_permission'
        ? 'Requesting microphone permission'
        : phase === 'listening'
          ? 'Listening for your voice. Recording in progress'
          : phase === 'calibrating'
            ? 'Hold steady. Recording in progress'
            : isSaving
              ? 'Saving calibration. Upload in progress'
              : isSuccess
                ? 'Calibration saved. Recording complete'
                : 'Try again';

  const content = (
    <>
      {phase === 'requesting_permission' || isSaving ? (
        <ActivityIndicator size="small" color={theme.primary} />
      ) : isSuccess ? (
        <AppIcon
          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
          size={46}
          color={contentColor}
        />
      ) : isError ? (
        <AppIcon
          name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
          size={40}
          color={iconColor}
        />
      ) : (
        <AppIcon
          name={{ ios: 'mic.fill', android: 'mic', web: 'mic' }}
          size={42}
          color={contentColor}
        />
      )}
      <Text
        style={[styles.label, { color: contentColor }]}
        maxFontSizeMultiplier={1.2}
        numberOfLines={2}
      >
        {visibleLabel}
      </Text>
    </>
  );

  return (
    <View style={styles.wrapper}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width={RING_SIZE} height={RING_SIZE}>
          <Circle
            cx={RING_CENTER}
            cy={RING_CENTER}
            r={RING_RADIUS}
            stroke={theme.border}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          {clampedProgress > 0 ? (
            <Circle
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              stroke={ringAccent}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - clampedProgress)}
              strokeLinecap="round"
              transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
            />
          ) : null}
        </Svg>
      </View>

      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled, busy: isBusy }}
        style={({ pressed }) => ({
          width: BUTTON_SIZE,
          height: BUTTON_SIZE,
          borderRadius: BUTTON_SIZE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          paddingHorizontal: 14,
          backgroundColor: buttonBackground,
          borderWidth: 2,
          borderColor: buttonBorder,
          opacity: pressed && !disabled ? 0.9 : 1,
          transform: [{ scale: pressed && !disabled ? 0.97 : 1 }],
        })}
      >
        {content}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  label: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
});
