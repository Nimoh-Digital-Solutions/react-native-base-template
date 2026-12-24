import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { captureException } from '@/lib/sentry';
import { tokenStorage } from '@/lib/storage';
import { linking } from '@/navigation/linking';
import { http } from './http';

/** Only real phones can receive push notifications. */
export const isPushAvailable = Platform.OS !== 'web' && Device.isDevice;

/** Show notifications while the app is open too. */
export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function createAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'default',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Tell the backend where to send notifications. Does nothing unless the user turned
 * them on and the phone allows it. Runs at each start, because the address can change.
 */
export async function registerPushDevice(): Promise<void> {
  if (!isPushAvailable || !tokenStorage.getPushEnabled()) return;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;

  await createAndroidChannel();
  const { data: token } = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
  });
  await http.post('/push/devices/', {
    expo_push_token: token,
    platform: Platform.OS,
    device_name: Device.deviceName ?? '',
  });
  tokenStorage.setPushToken(token);
}

/** Ask for permission and register. Returns false when the user or the phone refuses. */
export async function enablePush(): Promise<boolean> {
  // Android 13 only asks when there is a channel
  await createAndroidChannel();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  tokenStorage.setPushEnabled(true);
  try {
    await registerPushDevice();
    return true;
  } catch (error) {
    tokenStorage.setPushEnabled(false);
    throw error;
  }
}

/** Stop notifications to this phone, for the settings and before signing out. */
export async function unregisterPushDevice(): Promise<void> {
  const token = tokenStorage.getPushToken();
  if (!token) return;
  await http.delete('/push/devices/', { data: { expo_push_token: token } });
  tokenStorage.setPushToken(null);
}

export async function disablePush(): Promise<void> {
  await unregisterPushDevice();
  tokenStorage.setPushEnabled(false);
}

/**
 * Open the screen that a notification is about. The backend gives it as `data`:
 * `send_push_notification.delay(user_id, title, body, {"url": "<scheme>://settings"})`.
 * Other addresses are ignored.
 */
export function openNotification(response: Notifications.NotificationResponse) {
  const url = response.notification.request.content.data?.url;
  const isOurs = typeof url === 'string' && linking.prefixes.some((prefix) => url.startsWith(prefix));
  if (isOurs) Linking.openURL(url).catch((error: unknown) => captureException(error));
}
