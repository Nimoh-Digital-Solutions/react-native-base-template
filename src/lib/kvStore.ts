import { Platform } from 'react-native';
import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { captureException } from '@/lib/sentry';

/**
 * Storage for larger data, such as the query cache and changes made offline.
 *
 * It holds what the API returned, so it is encrypted. The key is in the keychain or
 * keystore of the phone. Without MMKV (web, Expo Go) data lasts until the app closes.
 */
export interface KvStore {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const KEY_NAME = 'storage_key';
const STORE_ID = 'app-storage';

function memoryStore(): KvStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value); },
    removeItem: (key) => { data.delete(key); },
  };
}

function getEncryptionKey(): string {
  const existing = SecureStore.getItem(KEY_NAME);
  if (existing) return existing;
  // 32 characters, as AES-256 needs
  const key = Array.from(getRandomBytes(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  SecureStore.setItem(KEY_NAME, key, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return key;
}

function openStore(): KvStore {
  if (Platform.OS === 'web') return memoryStore();
  try {
    // A plain import would crash in Expo Go, which does not contain this module
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createMMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const mmkv = createMMKV({
      id: STORE_ID,
      encryptionKey: getEncryptionKey(),
      encryptionType: 'AES-256',
    });
    return {
      getItem: (key) => mmkv.getString(key) ?? null,
      setItem: (key, value) => mmkv.set(key, value),
      removeItem: (key) => { mmkv.remove(key); },
    };
  } catch (error) {
    captureException(error, { context: 'openStore' });
    return memoryStore();
  }
}

export const kvStore = openStore();
