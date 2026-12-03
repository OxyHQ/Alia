import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useOxyRuntime } from '@oxy.so/services/runtime';
import {
  focusManager,
  onlineManager,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query';
import { type ReactNode, useEffect, useLayoutEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { createAccountQueryCache } from './account-query-cache';
import { createAliaQueryClient } from './query-client';
import { ALIA_ACCOUNT_QUERIES } from './query-keys';

/** The app's one React Query client, with the device's focus and connection. Above `OxyProvider`. */
export function AliaQueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createAliaQueryClient);
  useEffect(() => {
    // The browser's own events feed both managers; only its state at load is not an event.
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined') onlineManager.setOnline(navigator.onLine);
      return undefined;
    }
    const focus = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
    });
    // A network is there (`isConnected`); an unknown state counts as online.
    const stopNet = NetInfo.addEventListener((state) => {
      onlineManager.setOnline(state.isConnected !== false);
    });
    return () => {
      focus.remove();
      stopNet();
    };
  }, []);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/**
 * Keeps the account's queries ({@link ALIA_ACCOUNT_QUERIES}) with the account. Mounted once,
 * inside `OxyProvider`. It hears the Oxy runtime directly, which speaks after the new bearer is
 * committed and before React renders the new account.
 */
export function useAccountQueries(): void {
  const client = useQueryClient();
  const runtime = useOxyRuntime();
  const [cache] = useState(() =>
    createAccountQueryCache({ client, storage: AsyncStorage, ...ALIA_ACCOUNT_QUERIES }),
  );
  // A layout effect: before any child's query reads.
  useLayoutEffect(() => {
    const follow = () => cache.activate(runtime.getSnapshot().account?.id ?? null);
    follow();
    const unsubscribe = runtime.subscribe(follow);
    return () => {
      unsubscribe();
      cache.detach();
    };
  }, [cache, runtime]);
}
