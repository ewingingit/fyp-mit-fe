import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaceholderCard } from '@/components/ui/placeholder-card';

export default function TherapySessionScreen() {
  const { phraseId } = useLocalSearchParams<{ phraseId: string }>();

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ScreenHeader
        title="Therapy Session"
        subtitle="Six-step melodic intonation workflow scaffold."
      />

      <PlaceholderCard
        icon={{ ios: 'waveform', android: 'record_voice_over', web: 'record_voice_over' }}
        title="Session route ready"
        body={`Phrase ID: ${phraseId ?? 'unknown'}. The phase intro overlay, six-circle progress tracker, and tapping orb activity will live here.`}
      />
    </Screen>
  );
}
