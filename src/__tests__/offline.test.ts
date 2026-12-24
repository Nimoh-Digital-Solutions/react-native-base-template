import * as SecureStore from 'expo-secure-store';
import { createMMKV } from 'react-native-mmkv';
import { clearQueryCache, persistOptions, queryClient } from '@/lib/queryClient';
import {
  drainMutationQueue,
  enqueueMutation,
  pendingMutationCount,
} from '@/lib/offlineMutationQueue';
import { kvStore } from '@/lib/kvStore';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { mockServer } from '@/test-utils/server';

const change = (endpoint: string) => enqueueMutation({ endpoint, method: 'post', data: { a: 1 } });

beforeEach(() => useAuthStore.getState().logout());

it('encrypts what it stores, with a key that stays on this phone', () => {
  const { encryptionKey } = jest.mocked(createMMKV).mock.calls[0]![0]!;
  expect(encryptionKey).toMatch(/^[0-9a-f]{32}$/);
  expect(SecureStore.setItem).toHaveBeenCalledWith('storage_key', encryptionKey, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
});

it('sends changes in order when the connection is back', async () => {
  change('/a/');
  change('/b/');
  const requests = mockServer(() => ({ status: 200 }));
  await Promise.all([drainMutationQueue(), drainMutationQueue()]);
  expect(requests).toMatchObject([
    { url: '/a/', method: 'post', body: { a: 1 } },
    { url: '/b/' },
  ]);
  expect(pendingMutationCount()).toBe(0);
});

it('keeps changes while offline, without giving up', async () => {
  change('/a/');
  change('/b/');
  const requests = mockServer(() => 'offline');
  for (let i = 0; i < 5; i++) await drainMutationQueue();
  expect(pendingMutationCount()).toBe(2);
  expect(requests.every((r) => r.url === '/a/')).toBe(true);
});

it('drops a change that the server refuses, and gives up after three server errors', async () => {
  change('/refused/');
  mockServer(() => ({ status: 400 }));
  await expect(drainMutationQueue()).resolves.toEqual({ succeeded: 0, failed: 1 });

  change('/broken/');
  mockServer(() => ({ status: 500 }));
  for (let i = 0; i < 3; i++) await drainMutationQueue();
  expect(pendingMutationCount()).toBe(0);
});

it('keeps a change that is added while the queue is sent', async () => {
  change('/a/');
  let added = false;
  mockServer(() => {
    if (!added) change('/later/');
    added = true;
    return { status: 200 };
  });
  await drainMutationQueue();
  expect(pendingMutationCount()).toBe(1);
});

it('forgets everything of the user on sign-out', async () => {
  change('/a/');
  queryClient.setQueryData(['orders'], ['secret']);
  kvStore.setItem('app-rq-cache', 'secret');
  useAuthStore.getState().logout();
  expect(pendingMutationCount()).toBe(0);
  expect(queryClient.getQueryData(['orders'])).toBeUndefined();
  expect(kvStore.getItem('app-rq-cache')).toBeNull();
});

it('does not store queries that opt out', async () => {
  const cache = async (key: string, meta?: Record<string, unknown>) => {
    await queryClient.fetchQuery({ queryKey: [key], queryFn: () => 1, meta });
    const query = queryClient.getQueryCache().find({ queryKey: [key] })!;
    return persistOptions.dehydrateOptions!.shouldDehydrateQuery!(query);
  };
  expect(await cache('normal')).toBe(true);
  expect(await cache('private', { persist: false })).toBe(false);
  clearQueryCache();
});
