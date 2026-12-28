import { Text } from 'tamagui';

import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { useTheme } from '@/hooks/use-theme';

export default function CalibrationScreen() {
  const theme = useTheme();

  return (
    <Screen>
      <ScreenHeader
        title="Calibration"
        subtitle="Set up your voice so the app can recognize your comfortable range."
      />

      <PlaceholderCard
        icon={{ ios: 'mic', android: 'mic', web: 'mic' }}
        title="Voice calibration"
        body="Hold an ‘ahhhhhhhh’ for at least 3 seconds at your most comfortable voice."
      >
        <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
          Recording permission, the 1.2-second sound gate, sustained-voice progress, and retry
          states will live here.
        </Text>
      </PlaceholderCard>
    </Screen>
  );
}
