import { useRouter } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { ROUTES } from '@/constants/routes';

export default function TherapyScreen() {
  const router = useRouter();

  return (
    <Screen>
      <ScreenHeader
        title="Perform Therapy"
        subtitle="Choose an intoned phrase to begin a six-step session."
      />

      <PlaceholderCard
        icon={{ ios: 'waveform', android: 'record_voice_over', web: 'record_voice_over' }}
        title="Phrase library"
        body="Backend phrase cards with BPM, last attempted date, and independent reference-audio playback will live here."
      />

      <PlaceholderCard
        icon={{ ios: 'play.circle', android: 'play_arrow', web: 'play_arrow' }}
        title="Session route preview"
        body="Temporary scaffold shortcut to verify the session route. No phrase data is loaded."
      >
        <AppButton
          label="Open session scaffold"
          variant="secondary"
          onPress={() => router.push(ROUTES.session('scaffold'))}
        />
      </PlaceholderCard>
    </Screen>
  );
}
