import { Pressable } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { useTheme } from '@/hooks/use-theme';

type ProfileActionButtonProps = {
  label: string;
  onPress: () => void;
  tone?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
};

export function ProfileActionButton({
  label,
  onPress,
  tone = 'secondary',
  disabled = false,
}: ProfileActionButtonProps) {
  const theme = useTheme();

  const palette =
    tone === 'primary'
      ? { backgroundColor: theme.primary, borderColor: theme.primary, color: theme.primaryText }
      : tone === 'danger'
        ? { backgroundColor: theme.coralSoft, borderColor: theme.coral, color: theme.text }
        : { backgroundColor: theme.background, borderColor: theme.border, color: theme.text };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 16,
        paddingVertical: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 999,
        borderWidth: 1,
        backgroundColor: palette.backgroundColor,
        borderColor: palette.borderColor,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: palette.color, fontSize: 13, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}
