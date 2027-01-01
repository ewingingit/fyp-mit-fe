import { StyleSheet, View } from 'react-native';

import type { AttemptResult } from '@/api/types';
import { Text } from '@/components/ui/app-text';
import { useTheme } from '@/hooks/use-theme';
import { formatAccuracyScore } from '@/utils/scores';

type Metric = {
  label: string;
  value: string;
};

/**
 * Renders only accuracy values returned by the scoring service. The backend
 * does not expose a combined overall score, so none is averaged or invented
 * here.
 */
export function AccuracyBreakdown({ attempt }: { attempt: AttemptResult }) {
  const theme = useTheme();
  const metrics: Metric[] = [
    {
      label: 'Pronunciation accuracy',
      value: formatAccuracyScore(attempt.pronunciation_score),
    },
    {
      label: 'Prosody accuracy',
      value: formatAccuracyScore(attempt.prosody_score),
    },
  ];

  if (attempt.phase_number !== 5) {
    metrics.push({
      label: 'Pitch accuracy',
      value: formatAccuracyScore(attempt.pitch_score),
    });
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border },
      ]}
    >
      <Text
        style={{
          color: theme.primary,
          fontSize: 12,
          fontWeight: '800',
          letterSpacing: 1.1,
          textTransform: 'uppercase',
        }}
      >
        Accuracy results
      </Text>

      <View style={styles.overallRow}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              color: theme.text,
              fontSize: 17,
              lineHeight: 23,
              fontWeight: '800',
            }}
          >
            Overall accuracy score
          </Text>
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 13,
              lineHeight: 18,
            }}
          >
            The scoring service does not return a combined overall score, so none
            is calculated here.
          </Text>
        </View>
        <Text
          style={{
            color: theme.textSecondary,
            fontSize: 16,
            fontWeight: '800',
            textAlign: 'right',
          }}
        >
          Not available
        </Text>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      <View style={{ gap: 12 }}>
        {metrics.map((metric) => (
          <View key={metric.label} style={styles.metricRow}>
            <Text
              style={{
                color: theme.textSecondary,
                fontSize: 15,
                lineHeight: 21,
                flex: 1,
              }}
            >
              {metric.label}
            </Text>
            <Text
              style={{
                color: theme.text,
                fontSize: 17,
                fontWeight: '800',
              }}
            >
              {metric.value}
            </Text>
          </View>
        ))}
      </View>

      {attempt.phase_number === 5 ? (
        <Text
          style={{
            color: theme.textSecondary,
            fontSize: 13,
            lineHeight: 18,
          }}
        >
          Pitch accuracy is not measured for the Functional Test.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
  },
  overallRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
