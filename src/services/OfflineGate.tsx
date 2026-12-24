import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { drainMutationQueue } from '@/lib/offlineMutationQueue';
import { queryClient } from '@/lib/queryClient';

/** When the connection is back, send what was changed offline, then get fresh data. */
export function OfflineGate() {
  const { isOnline } = useNetworkStatus();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOffline.current = true;
      return;
    }
    if (!isAuthenticated) return;

    void drainMutationQueue().then(() => {
      if (wasOffline.current) void queryClient.invalidateQueries();
      wasOffline.current = false;
    });
  }, [isOnline, isAuthenticated]);

  return null;
}
