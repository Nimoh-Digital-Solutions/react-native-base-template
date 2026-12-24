import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { captureException } from '@/lib/sentry';
import { openNotification, registerPushDevice } from './push';

export function PushGate() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated || Platform.OS === 'web') return;
    const register = () => {
      registerPushDevice().catch((error: unknown) =>
        captureException(error, { context: 'registerPushDevice' }),
      );
    };
    register();

    const tokenChange = Notifications.addPushTokenListener(register);
    return () => tokenChange.remove();
  }, [isAuthenticated]);

  // Also the one that started the app
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!isAuthenticated || !tapped) return;
    Notifications.clearLastNotificationResponse();
    openNotification(tapped);
  }, [isAuthenticated, tapped]);

  return null;
}
