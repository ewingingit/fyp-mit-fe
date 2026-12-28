import { useRouter } from 'expo-router';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { ROUTES } from '@/constants/routes';

export default function HistoryScreen() {
  const router = useRouter();

  return (
    <Screen>
      <ScreenHeader
        title="History"
        subtitle="Review past attempts, accuracy results, and recordings."
      />

      <PlaceholderCard
        icon={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }}
        title="Performance history"
        body="Attempt cards with dates, evaluation status, accuracy results, and authorized recording playback will live here."
      />

      <PlaceholderCard
        icon={{ ios: 'chart.bar.doc.horizontal', android: 'check_circle', web: 'check_circle' }}
        title="Attempt detail route preview"
        body="Temporary scaffold shortcut to verify the attempt detail route. No attempt data is loaded."
      >
        <AppButton
          label="Open attempt scaffold"
          variant="secondary"
          onPress={() => router.push(ROUTES.attempt('scaffold'))}
        />
      </PlaceholderCard>
    </Screen>
  );
}
