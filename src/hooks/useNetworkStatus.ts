import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const handleOnline = () => {
        setIsOnline(true);
      };
      const handleOffline = () => setIsOnline(false);

      const win = globalThis.window as Window | undefined;
      if (!win?.addEventListener || typeof win.removeEventListener !== 'function') return;

      win.addEventListener('online', handleOnline);
      win.addEventListener('offline', handleOffline);
      setIsOnline(globalThis.navigator?.onLine ?? true);

      return () => {
        win.removeEventListener('online', handleOnline);
        win.removeEventListener('offline', handleOffline);
      };
    }

    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected ?? false);
    });

    return () => unsubscribe();
  }, []);

  return { isOnline };
}
