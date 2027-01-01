import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import type { Phrase } from '@/api/types';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { ROUTES } from '@/constants/routes';
import { useCalibrationStatus } from '@/features/calibration/calibration-status';
import { PhraseCard } from '@/features/therapy/components/phrase-card';
import { useReferenceAudioPreview } from '@/features/therapy/hooks/use-reference-audio-preview';
import { useTheme } from '@/hooks/use-theme';
import { listPhrases } from '@/api/phrases';
import { getUserFacingError } from '@/utils/errors';

export default function TherapyScreen() {
  const router = useRouter();
  const theme = useTheme();
  const {
    isCalibrated,
    isLoading: isCalibrationLoading,
    error: calibrationError,
    refresh: refreshCalibration,
  } = useCalibrationStatus();
  const preview = useReferenceAudioPreview();

  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    listPhrases()
      .then((data) => {
        if (cancelled) return;
        setPhrases(data);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(getUserFacingError(error, 'Could not load phrases. Please try again.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleSelectPhrase = (phrase: Phrase) => {
    if (!isCalibrated) {
      router.push(ROUTES.calibration);
      return;
    }
    router.push(ROUTES.session(phrase.id));
  };

  const showCalibrated = isCalibrated && !isCalibrationLoading && !calibrationError;
  const bannerAccent = isCalibrationLoading
    ? theme.primary
    : showCalibrated
      ? theme.sage
      : theme.coral;
  const bannerTint = isCalibrationLoading
    ? theme.primarySoft
    : showCalibrated
      ? theme.sageSoft
      : theme.coralSoft;
  const bannerTitle = isCalibrationLoading
    ? 'Checking voice calibration…'
    : calibrationError
      ? 'Couldn’t check voice calibration'
      : showCalibrated
        ? 'Voice calibrated'
        : 'Voice calibration needed before recording';

  return (
    <Screen>
      <ScreenHeader
        title="Perform Therapy"
        subtitle="Choose an intoned phrase to begin a six-step session."
      />

      <View
        style={[
          styles.calibrationRow,
          {
            backgroundColor: bannerTint,
            borderColor: bannerAccent,
          },
        ]}
        accessibilityLiveRegion="polite"
      >
        {isCalibrationLoading ? (
          <ActivityIndicator size="small" color={bannerAccent} />
        ) : (
          <AppIcon
            name={
              showCalibrated
                ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                : { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
            }
            size={20}
            color={bannerAccent}
          />
        )}
        <Text
          style={{
            color: theme.text,
            fontSize: 14,
            lineHeight: 20,
            fontWeight: '700',
            flex: 1,
            minWidth: 0,
          }}
        >
          {bannerTitle}
        </Text>
        {!isCalibrationLoading && (calibrationError || !showCalibrated) ? (
          <Pressable
            onPress={
              calibrationError ? refreshCalibration : () => router.push(ROUTES.calibration)
            }
            accessibilityRole="button"
            accessibilityLabel={
              calibrationError ? 'Retry voice calibration check' : 'Go to Calibration'
            }
            style={({ pressed }) => ({
              minHeight: 44,
              minWidth: 44,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: theme.surface,
              opacity: pressed ? 0.78 : 1,
            })}
          >
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '800' }}>
              {calibrationError ? 'Retry' : 'Calibrate'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.stateBlock} accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.textSecondary, fontSize: 15 }}>Loading phrases…</Text>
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
      ) : loadError ? (
        <PlaceholderCard
          icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
          title="Couldn't load phrases"
          body={loadError}
        >
          <AppButton
            label="Try again"
            variant="secondary"
            onPress={() => {
              setIsLoading(true);
              setLoadError(null);
              setReloadKey((value) => value + 1);
            }}
          />
        </PlaceholderCard>
      ) : phrases.length === 0 ? (
        <PlaceholderCard
          icon={{ ios: 'waveform', android: 'record_voice_over', web: 'record_voice_over' }}
          title="No phrases yet"
          body="Create a sentence to add an intoned phrase to your library."
        >
          <AppButton label="Create a sentence" onPress={() => router.push(ROUTES.create)} />
        </PlaceholderCard>
      ) : (
        <View style={{ gap: 12 }}>
          {phrases.map((phrase, index) => (
            <PhraseCard
              key={phrase.id}
              phrase={phrase}
              index={index}
              isPlaying={preview.playingPhraseId === phrase.id}
              isLoadingAudio={preview.loadingPhraseId === phrase.id}
              onPress={() => handleSelectPhrase(phrase)}
              onPressAudio={() => {
                void preview.toggle(phrase.id);
              }}
              audioError={preview.error?.phraseId === phrase.id ? preview.error.message : null}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  calibrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  stateBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 28,
  },
  skeletonCard: {
    height: 96,
    borderRadius: 22,
    borderWidth: 1,
    opacity: 0.7,
  },
});
