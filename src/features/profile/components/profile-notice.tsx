import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type ProfileNoticeProps = {
  tone: 'error' | 'success';
  message: string;
};

export function ProfileNotice({ tone, message }: ProfileNoticeProps) {
  const theme = useTheme();
  const isError = tone === 'error';
  const color = isError ? theme.coral : theme.sage;
  const backgroundColor = isError ? theme.coralSoft : theme.sageSoft;

  return (
    <View
      style={[styles.banner, { backgroundColor, borderColor: color }]}
      accessibilityLiveRegion="polite"
      role="alert"
    >
      <AppIcon
        name={
          isError
            ? { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
            : { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
        }
        size={20}
        color={color}
      />
      <Text style={[styles.text, { color: theme.text }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  text: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
});
