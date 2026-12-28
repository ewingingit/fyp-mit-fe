import type { ReactNode } from 'react';
import { Text, XStack, YStack } from 'tamagui';

import { AppIcon, type AppIconName } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type PlaceholderCardProps = {
  icon: AppIconName;
  title: string;
  body: string;
  children?: ReactNode;
};

export function PlaceholderCard({ icon, title, body, children }: PlaceholderCardProps) {
  const theme = useTheme();

  return (
    <YStack
      style={{
        gap: 12,
        padding: 20,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.surface,
      }}
    >
      <XStack
        style={{
          width: 48,
          height: 48,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 999,
          backgroundColor: theme.primarySoft,
        }}
      >
        <AppIcon name={icon} size={24} color={theme.primary} />
      </XStack>
      <YStack style={{ gap: 6 }}>
        <Text style={{ color: theme.text, fontSize: 18, lineHeight: 24, fontWeight: '700' }}>
          {title}
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 15, lineHeight: 22 }}>{body}</Text>
      </YStack>
      {children}
    </YStack>
  );
}
