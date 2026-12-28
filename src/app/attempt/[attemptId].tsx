import { useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaceholderCard } from '@/components/ui/placeholder-card';

export default function AttemptDetailScreen() {
  const { attemptId } = useLocalSearchParams<{ attemptId: string }>();

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ScreenHeader
        title="Attempt Detail"
        subtitle="Accuracy feedback scaffold."
      />

      <PlaceholderCard
        icon={{ ios: 'chart.bar.doc.horizontal', android: 'check_circle', web: 'check_circle' }}
        title="Attempt route ready"
        body={`Attempt ID: ${attemptId ?? 'unknown'}. Overall accuracy score, pronunciation/prosody/pitch accuracy, and evaluation states will live here.`}
      />
    </Screen>
  );
}
