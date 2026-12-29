import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function IndexScreen() {
  const { user, isLoading } = useAuth();
  const theme = useTheme();

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.background,
        }}
      >
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return <Redirect href={user ? ROUTES.therapy : ROUTES.login} />;
}
