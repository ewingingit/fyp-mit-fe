import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useTheme } from '@/hooks/use-theme';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
};

export function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.copy}>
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
      </View>
      <ThemeToggle />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
});
