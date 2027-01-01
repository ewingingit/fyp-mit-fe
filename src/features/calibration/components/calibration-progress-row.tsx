import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

export type CalibrationProgressTone = 'waiting' | 'active' | 'passed' | 'failed';

type CalibrationProgressRowProps = {
  title: string;
  requirement: string;
  progressMs: number;
  targetMs: number;
  tone: CalibrationProgressTone;
};

export function CalibrationProgressRow({
  title,
  requirement,
  progressMs,
  targetMs,
  tone,
}: CalibrationProgressRowProps) {
  const theme = useTheme();
  const clampedMs = Math.max(0, Math.min(progressMs, targetMs));
  const percent = targetMs > 0 ? clampedMs / targetMs : 0;
  const accent =
    tone === 'passed'
      ? theme.sage
      : tone === 'failed'
        ? theme.coral
        : tone === 'active'
          ? theme.primary
          : theme.muted;

  const statusLabel =
    tone === 'passed'
      ? 'Passed'
      : tone === 'failed'
        ? 'Not met'
        : tone === 'active'
          ? `${(clampedMs / 1000).toFixed(1)} / ${(targetMs / 1000).toFixed(1)} s`
          : 'Waiting';

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${title}, ${requirement}`}
      accessibilityValue={{
        min: 0,
        max: targetMs,
        now: Math.round(clampedMs),
        text: statusLabel,
      }}
    >
      <View style={styles.header}>
        {tone === 'passed' ? (
          <AppIcon
            name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
            size={20}
            color={theme.sage}
          />
        ) : tone === 'failed' ? (
          <AppIcon
            name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
            size={20}
            color={theme.coral}
          />
        ) : (
          <View
            style={[
              styles.pendingIndicator,
              { borderColor: tone === 'active' ? theme.primary : theme.muted },
            ]}
          >
            {tone === 'active' ? (
              <View style={[styles.pendingDot, { backgroundColor: theme.primary }]} />
            ) : null}
          </View>
        )}

        <View style={styles.copy}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          <Text style={[styles.requirement, { color: theme.textSecondary }]}>{requirement}</Text>
        </View>

        <Text style={[styles.status, { color: theme.text }]}>{statusLabel}</Text>
      </View>

      <View style={[styles.track, { backgroundColor: theme.backgroundElement }]}>
        <View
          style={[
            styles.fill,
            { width: `${percent * 100}%`, backgroundColor: accent },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 7,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pendingIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pendingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '700',
  },
  requirement: {
    fontSize: 12,
    lineHeight: 17,
  },
  status: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    flexShrink: 0,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
