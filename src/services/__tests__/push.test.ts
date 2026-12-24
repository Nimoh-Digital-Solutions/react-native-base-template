import { Linking } from 'react-native';
import type { NotificationResponse } from 'expo-notifications';
import * as Notifications from 'expo-notifications';
import { tokenStorage } from '@/lib/storage';
import { linking } from '@/navigation/linking';
import {
  disablePush,
  enablePush,
  openNotification,
  registerPushDevice,
} from '@/services/push';
import { mockServer } from '@/test-utils/server';

const TOKEN = 'ExponentPushToken[test]';

beforeEach(() => {
  tokenStorage.setPushEnabled(false);
  tokenStorage.setPushToken(null);
  tokenStorage.setTokens('a', 'r');
});

it('registers only after the user turned it on', async () => {
  const requests = mockServer(() => ({ status: 201 }));
  await registerPushDevice();
  expect(requests).toHaveLength(0);

  await expect(enablePush()).resolves.toBe(true);
  expect(requests).toMatchObject([
    {
      url: '/push/devices/',
      method: 'post',
      body: { expo_push_token: TOKEN, platform: 'ios', device_name: 'Test phone' },
    },
  ]);
});

it('stays off when the user refuses, or the server fails', async () => {
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ granted: false } as never);
  await expect(enablePush()).resolves.toBe(false);
  mockServer(() => ({ status: 400 }));
  await expect(enablePush()).rejects.toThrow();
  expect(tokenStorage.getPushEnabled()).toBe(false);
});

it('tells the backend to stop', async () => {
  const requests = mockServer(({ method }) => ({ status: method === 'post' ? 201 : 204 }));
  await enablePush();
  await disablePush();
  expect(requests[1]).toMatchObject({ method: 'delete', body: { expo_push_token: TOKEN } });
  expect(tokenStorage.getPushToken()).toBeNull();
});

it('opens only screens of this app', () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const tap = (url: unknown) =>
    openNotification({
      notification: { request: { content: { data: { url } } } },
    } as unknown as NotificationResponse);

  tap('https://evil.example');
  tap(undefined);
  expect(openURL).not.toHaveBeenCalled();
  tap(`${linking.prefixes[0]}settings`);
  expect(openURL).toHaveBeenCalledWith(`${linking.prefixes[0]}settings`);
});
