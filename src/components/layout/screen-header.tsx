import { Text } from 'react-native';
import { YStack } from 'tamagui';

import { useTheme } from '@/hooks/use-theme';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
};

export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  const theme = useTheme();

  return (
    <YStack style={{ gap: 6 }}>
      <Text
        accessibilityRole="header"
        style={{
          color: theme.text,
          fontSize: 28,
          lineHeight: 34,
          fontWeight: '700',
          letterSpacing: -0.3,
        }}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>
          {subtitle}
        </Text>
      ) : null}
    </YStack>
  );
}
