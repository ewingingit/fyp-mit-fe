import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon, type AppIconName } from '@/components/ui/icon';
import type { UserRole } from '@/api/types';
import { useTheme } from '@/hooks/use-theme';

type RoleSelectorProps = {
  value: UserRole;
  onChange: (role: UserRole) => void;
  disabled?: boolean;
};

const ROLE_OPTIONS: {
  value: UserRole;
  title: string;
  description: string;
  icon: AppIconName;
}[] = [
  {
    value: 'patient',
    title: 'Patient',
    description: 'Practice and track your own therapy.',
    icon: { ios: 'person', android: 'person', web: 'person' },
  },
  {
    value: 'clinician',
    title: 'Clinician',
    description: 'Support patients who approve your access.',
    icon: { ios: 'stethoscope', android: 'medical_services', web: 'medical_services' },
  },
];

export function RoleSelector({ value, onChange, disabled = false }: RoleSelectorProps) {
  const theme = useTheme();

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>Account role</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {ROLE_OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              accessibilityLabel={`${option.title}: ${option.description}`}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => ({
                flex: 1,
                gap: 6,
                padding: 12,
                borderRadius: 16,
                borderWidth: 1.5,
                borderColor: selected ? theme.primary : theme.border,
                backgroundColor: selected ? theme.primarySoft : theme.background,
                opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
              })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppIcon name={option.icon} size={22} color={selected ? theme.primary : theme.textSecondary} />
                <Text
                  style={{
                    color: selected ? theme.primary : theme.text,
                    fontSize: 15,
                    fontWeight: '800',
                  }}
                >
                  {option.title}
                </Text>
              </View>
              <Text style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 17 }}>
                {option.description}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
