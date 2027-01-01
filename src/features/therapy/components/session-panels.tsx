import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import type { Phrase, TherapySession } from '@/api/types';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';
import { formatAccuracyScore } from '@/utils/scores';

export function EvaluatingPanel({ message }: { message: string }) {
  const theme = useTheme();

  return (
    <View style={styles.centerFill} accessibilityLiveRegion="polite">
      <LinearGradient
        colors={[theme.surface, theme.primarySoft]}
        style={[styles.panel, { borderColor: theme.border }]}
      >
        <ActivityIndicator size="large" color={theme.primary} />
        <Text
          style={{
            color: theme.text,
            fontSize: 16,
            lineHeight: 23,
            fontWeight: '700',
            textAlign: 'center',
          }}
        >
          {message}
        </Text>
      </LinearGradient>
    </View>
  );
}

export function RetryPanel({
  message,
  onRetry,
  onSkip,
  skipping,
}: {
  message: string;
  onRetry: () => void;
  onSkip?: () => void;
  skipping: boolean;
}) {
  const theme = useTheme();

  return (
    <View style={styles.centerFill}>
      <LinearGradient
        colors={[theme.coralSoft, theme.surface]}
        style={[styles.panel, { borderColor: theme.coral }]}
        accessibilityLiveRegion="assertive"
      >
        <AppIcon
          name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
          size={28}
          color={theme.coral}
        />
        <Text
          style={{
            color: theme.text,
            fontSize: 16,
            lineHeight: 23,
            textAlign: 'center',
          }}
        >
          {message}
        </Text>
        <View style={{ width: '100%', gap: 10 }}>
          <AppButton label="Try again" onPress={onRetry} />
          {onSkip ? (
            <AppButton
              label={skipping ? 'Skipping…' : 'Skip step'}
              variant="secondary"
              onPress={onSkip}
              disabled={skipping}
              accessibilityLabel="Skip this step and continue"
            />
          ) : null}
        </View>
        {onSkip ? (
          <Text
            style={{
              color: theme.textSecondary,
              fontSize: 13,
              lineHeight: 18,
              textAlign: 'center',
            }}
          >
            Skipping moves on without changing this attempt&apos;s accuracy scores.
          </Text>
        ) : null}
      </LinearGradient>
    </View>
  );
}

export function SessionSummary({
  session,
  phrase,
  onDone,
}: {
  session: TherapySession;
  phrase: Phrase;
  onDone: () => void;
}) {
  const theme = useTheme();
  const scores = [
    { label: 'Pronunciation accuracy', value: session.final_pronunciation_score },
    { label: 'Prosody accuracy', value: session.final_prosody_score },
    { label: 'Pitch accuracy', value: session.final_pitch_score },
  ];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[theme.surface, theme.primarySoft]}
        style={[styles.summaryCard, { borderColor: theme.border }]}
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
        <Text
          style={{
            color: theme.text,
            fontSize: 20,
            lineHeight: 27,
            fontWeight: '700',
          }}
        >
          “{phrase.text}”
        </Text>
        <View style={{ gap: 12 }}>
          {scores.map((item) => (
            <View key={item.label} style={styles.scoreRow}>
              <Text
                style={{
                  color: theme.textSecondary,
                  fontSize: 15,
                  lineHeight: 21,
                  flex: 1,
                }}
              >
                {item.label}
              </Text>
              <Text
                style={{
                  color: item.value === null ? theme.textSecondary : theme.text,
                  fontSize: 17,
                  fontWeight: '800',
                }}
              >
                {formatAccuracyScore(item.value)}
              </Text>
            </View>
          ))}
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>
          Component scores are returned by the scoring service from your recorded attempts.
        </Text>
      </LinearGradient>

      {session.next_steps_comment ? (
        <LinearGradient
          colors={[theme.primarySoft, theme.surface]}
          style={[styles.summaryCard, { borderColor: theme.primary }]}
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
            Next steps
          </Text>
          <Text style={{ color: theme.text, fontSize: 15, lineHeight: 22 }}>
            {session.next_steps_comment}
          </Text>
        </LinearGradient>
      ) : null}

      <AppButton
        label="Done"
        onPress={onDone}
        accessibilityLabel="Finish session and return to phrase library"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centerFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  panel: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 22,
    borderRadius: 0,
    borderWidth: 1,
  },
  summaryCard: {
    gap: 12,
    padding: 20,
    borderRadius: 0,
    borderWidth: 1,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
