import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { Phrase } from '@/api/types';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';
import { formatLastAttempted } from '@/utils/time';

type PhraseCardProps = {
  phrase: Phrase;
  index: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  onPress: () => void;
  onPressAudio: () => void;
  audioError?: string | null;
};

export function PhraseCard({
  phrase,
  index,
  isPlaying,
  isLoadingAudio,
  onPress,
  onPressAudio,
  audioError,
}: PhraseCardProps) {
  const theme = useTheme();
  const useSageAccent = index % 2 === 1;
  const accentTint = useSageAccent ? theme.sageSoft : theme.primarySoft;
  const accentColor = useSageAccent ? theme.sage : theme.primary;
  const lastAttemptedLabel = formatLastAttempted(phrase.last_attempted);

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          shadowColor: '#0B2225',
        },
      ]}
    >
      <View style={[styles.accentBar, { backgroundColor: accentColor }]} />

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${phrase.text}. ${phrase.bpm} BPM. ${lastAttemptedLabel}. Start six-step session.`}
        accessibilityHint="Opens the six-step therapy session for this phrase"
        style={({ pressed }) => ({
          flex: 1,
          paddingVertical: 16,
          paddingLeft: 14,
          paddingRight: 6,
          gap: 10,
          opacity: pressed ? 0.76 : 1,
        })}
      >
        <Text
          style={{
            color: theme.text,
            fontSize: 19,
            lineHeight: 26,
            fontWeight: '700',
            letterSpacing: -0.1,
          }}
        >
          {phrase.text}
        </Text>

        <View style={styles.metaRow}>
          <View style={[styles.bpmPill, { backgroundColor: accentTint }]}>
            <Text style={{ color: theme.text, fontSize: 13, fontWeight: '800' }}>
              {phrase.bpm} BPM
            </Text>
          </View>

          <View style={styles.attemptedRow}>
            <AppIcon
              name={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
              size={15}
              color={theme.textSecondary}
            />
            <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18, flexShrink: 1 }}>
              {lastAttemptedLabel}
            </Text>
          </View>
        </View>

        {audioError ? (
          <View style={styles.errorRow} accessibilityLiveRegion="polite">
            <AppIcon
              name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
              size={15}
              color={theme.coral}
            />
            <Text style={{ color: theme.coral, fontSize: 13, lineHeight: 18, flexShrink: 1 }}>
              {audioError}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <View style={styles.speakerWrap}>
        <Pressable
          onPress={onPressAudio}
          disabled={isLoadingAudio}
          accessibilityRole="button"
          accessibilityLabel={
            isPlaying
              ? `Stop reference audio for ${phrase.text}`
              : `Play reference audio for ${phrase.text}`
          }
          accessibilityState={{ disabled: isLoadingAudio, busy: isLoadingAudio }}
          hitSlop={6}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: accentTint,
            opacity: isLoadingAudio ? 0.7 : pressed ? 0.78 : 1,
            transform: [{ scale: pressed && !isLoadingAudio ? 0.96 : 1 }],
          })}
        >
          {isLoadingAudio ? (
            <ActivityIndicator size="small" color={accentColor} />
          ) : (
            <AppIcon
              name={{
                ios: isPlaying ? 'stop.fill' : 'speaker.wave.2.fill',
                android: isPlaying ? 'stop' : 'volume_up',
                web: isPlaying ? 'stop' : 'volume_up',
              }}
              size={24}
              color={accentColor}
            />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  accentBar: {
    width: 6,
    alignSelf: 'stretch',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  bpmPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  attemptedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  speakerWrap: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
