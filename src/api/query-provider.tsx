import { QueryClientProvider, focusManager, onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { useEffect, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

import { queryClient } from '@/api/query-client';

function handleAppStateChange(status: AppStateStatus) {
  focusManager.setFocused(status === 'active');
}

export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    onlineManager.setEventListener((setOnline) => {
      let initialized = false;
      const subscription = Network.addNetworkStateListener((state) => {
        initialized = true;
        setOnline(Boolean(state.isConnected));
      });

      Network.getNetworkStateAsync()
        .then((state) => {
          if (!initialized) setOnline(Boolean(state.isConnected));
        })
        .catch(() => {
          // The next connectivity event will update onlineManager.
        });

      return () => subscription.remove();
    });

    return () => {
      onlineManager.setEventListener(() => undefined);
    };
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
