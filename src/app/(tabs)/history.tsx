import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/auth-context';
import { AttemptHistoryCard } from '@/features/history/components/attempt-history-card';
import { useAttemptHistory } from '@/features/history/hooks/use-attempt-history';
import { useAttemptRecordingPlayback } from '@/features/history/hooks/use-attempt-recording-playback';
import { useTheme } from '@/hooks/use-theme';

const PAGE_SIZE = 20;

export default function HistoryScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const history = useAttemptHistory();
  const playback = useAttemptRecordingPlayback();
  const { stop: stopPlayback } = playback;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useFocusEffect(
    useCallback(() => {
      return () => {
        stopPlayback();
      };
    }, [stopPlayback])
  );

  const visibleItems = history.items.slice(0, visibleCount);
  const remainingCount = history.items.length - visibleItems.length;

  let content;

  if (history.phase === 'loading') {
    content = (
      <View style={styles.stateBlock} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textSecondary, fontSize: 15 }}>
          Loading attempt history…
        </Text>
        <View style={{ width: '100%', gap: 12, marginTop: 8, pointerEvents: 'none' }}>
          {[0, 1].map((key) => (
            <View
              key={key}
              style={[
                styles.skeletonCard,
                { backgroundColor: theme.backgroundElement, borderColor: theme.border },
              ]}
            />
          ))}
        </View>
      </View>
    );
  } else if (history.loadError) {
    content = (
      <PlaceholderCard
        icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
        title="Couldn't load attempt history"
        body={history.loadError}
      >
        <AppButton label="Try again" variant="secondary" onPress={history.refresh} />
      </PlaceholderCard>
    );
  } else if (history.items.length === 0) {
    content =
      user?.role === 'clinician' ? (
        <PlaceholderCard
          icon={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }}
          title="Attempt history stays on the patient’s device"
          body="This prototype stores past attempts on the device where therapy was recorded. Sign in with the patient account on that device to review its history."
        >
          <AppButton
            label="Go to Profile"
            variant="secondary"
            onPress={() => router.push(ROUTES.profile)}
          />
        </PlaceholderCard>
      ) : (
        <PlaceholderCard
          icon={{ ios: 'waveform', android: 'record_voice_over', web: 'record_voice_over' }}
          title="No attempts yet"
          body="Finish a singing or speaking step in therapy to see its accuracy results and recording here."
        >
          <AppButton label="Start therapy" onPress={() => router.push(ROUTES.therapy)} />
        </PlaceholderCard>
      );
  } else {
    content = (
      <>
        <View style={styles.listHeader}>
          <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '600' }}>
            {history.items.length} {history.items.length === 1 ? 'attempt' : 'attempts'}
          </Text>
          <Pressable
            onPress={history.refresh}
            disabled={history.isRefreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh attempt history"
            accessibilityState={{ disabled: history.isRefreshing, busy: history.isRefreshing }}
            style={({ pressed }) => [
              styles.refreshButton,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: history.isRefreshing ? 0.7 : pressed ? 0.78 : 1,
              },
            ]}
          >
            {history.isRefreshing ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <AppIcon
                name={{ ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' }}
                size={16}
                color={theme.primary}
              />
            )}
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '800' }}>
              {history.isRefreshing ? 'Refreshing…' : 'Refresh'}
            </Text>
          </Pressable>
        </View>

        {history.refreshError ? (
          <View
            style={[
              styles.refreshErrorCard,
              { backgroundColor: theme.coralSoft, borderColor: theme.coral },
            ]}
            accessibilityLiveRegion="polite"
          >
            <View style={styles.refreshErrorCopy}>
              <AppIcon
                name={{
                  ios: 'exclamationmark.triangle.fill',
                  android: 'warning',
                  web: 'warning',
                }}
                size={18}
                color={theme.coral}
              />
              <Text
                style={{
                  color: theme.text,
                  fontSize: 14,
                  lineHeight: 20,
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {history.refreshError}
              </Text>
            </View>
            <AppButton
              label="Try again"
              variant="secondary"
              onPress={history.refresh}
              disabled={history.isRefreshing}
            />
          </View>
        ) : null}

        <View style={styles.list}>
          {visibleItems.map((item) => (
            <AttemptHistoryCard
              key={item.id}
              record={item}
              recordingAvailable={item.recordingAvailable}
              isPlaying={playback.playingAttemptId === item.id}
              isLoadingAudio={playback.loadingAttemptId === item.id}
              audioError={
                playback.error?.attemptId === item.id ? playback.error.message : null
              }
              onPress={() => router.push(ROUTES.attempt(item.id))}
              onPressAudio={() => {
                void playback.toggle(item.id, item.localRecordingUri);
              }}
            />
          ))}
        </View>

        {remainingCount > 0 ? (
          <AppButton
            label={`Show older attempts (${remainingCount})`}
            variant="secondary"
            onPress={() => setVisibleCount((count) => count + PAGE_SIZE)}
          />
        ) : null}
      </>
    );
  }

  return (
    <Screen
      refreshing={history.isRefreshing && history.phase === 'ready'}
      onRefresh={history.refresh}
    >
      <View style={styles.content}>
        <ScreenHeader
          title="History"
          subtitle="Review attempts recorded on this device, their accuracy results, and recordings."
        />
        {content}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: 16,
  },
  stateBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 28,
  },
  skeletonCard: {
    height: 196,
    borderRadius: 22,
    borderWidth: 1,
    opacity: 0.7,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  refreshButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  refreshErrorCard: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  refreshErrorCopy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  list: {
    gap: 12,
  },
});
