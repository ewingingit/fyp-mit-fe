import { Pressable } from 'react-native';

import { AppIcon } from '@/components/ui/icon';
import { useThemeMode } from '@/features/theme/theme-context';
import { useTheme } from '@/hooks/use-theme';

export function ThemeToggle() {
  const theme = useTheme();
  const { isDark, toggleMode } = useThemeMode();

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Dark mode"
      accessibilityHint={isDark ? 'Switches to light mode' : 'Switches to dark mode'}
      accessibilityState={{ checked: isDark }}
      hitSlop={8}
      onPress={toggleMode}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        borderWidth: 1,
        borderColor: theme.border,
        backgroundColor: theme.surface,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <AppIcon
        name={
          isDark
            ? { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' }
            : { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' }
        }
        size={22}
        color={theme.primary}
      />
    </Pressable>
  );
}
