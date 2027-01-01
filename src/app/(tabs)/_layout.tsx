import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';

import { AppIcon } from '@/components/ui/icon';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function TabLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: {
          fontFamily: Fonts.sans,
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
      }}
    >
      <Tabs.Screen
        name="therapy"
        options={{
          title: 'Perform Therapy',
          tabBarAccessibilityLabel: 'Perform Therapy tab',
          tabBarIcon: ({ color }) => (
            <AppIcon
              name={{ ios: 'waveform', android: 'record_voice_over', web: 'record_voice_over' }}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="create"
        options={{
          title: 'Create Sentence',
          tabBarAccessibilityLabel: 'Create Sentence tab',
          tabBarIcon: ({ color }) => (
            <AppIcon
              name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calibration"
        options={{
          title: 'Calibration',
          tabBarAccessibilityLabel: 'Calibration tab',
          tabBarIcon: ({ color }) => (
            <AppIcon
              name={{ ios: 'mic', android: 'mic', web: 'mic' }}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarAccessibilityLabel: 'History tab',
          tabBarIcon: ({ color }) => (
            <AppIcon
              name={{
                ios: 'clock.arrow.circlepath',
                android: 'history',
                web: 'history',
              }}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarAccessibilityLabel: 'Profile tab',
          tabBarIcon: ({ color }) => (
            <AppIcon
              name={{
                ios: 'person.crop.circle',
                android: 'account_circle',
                web: 'account_circle',
              }}
              size={24}
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
