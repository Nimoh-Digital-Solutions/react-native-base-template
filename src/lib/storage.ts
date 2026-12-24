import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { User } from '@shared/types/user';
import { userSchema } from '@shared/schemas/user.schema';

/** Only on this phone, not in backups, and only while it is unlocked. */
const SECURE: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/**
 * Platform-aware key-value storage.
 * - iOS / Android: expo-secure-store (hardware-encrypted keychain)
 * - Web: sessionStorage for tokens (cleared on tab close, not XSS-persistent)
 */
const kv = {
  get(key: string): string | null {
    if (Platform.OS === 'web') {
      return sessionStorage.getItem(key);
    }
    return SecureStore.getItem(key);
  },
  set(key: string, value: string) {
    if (Platform.OS === 'web') {
      sessionStorage.setItem(key, value);
    } else {
      SecureStore.setItem(key, value, SECURE);
    }
  },
  remove(key: string) {
    if (Platform.OS === 'web') {
      sessionStorage.removeItem(key);
    } else {
      void SecureStore.deleteItemAsync(key);
    }
  },
};

const Keys = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  REMEMBER_ME: 'remember_me',
  BIOMETRIC_ENABLED: 'biometric_enabled',
  USER: 'user',
  PUSH_ENABLED: 'push_enabled',
  PUSH_TOKEN: 'push_token',
} as const;

export const tokenStorage = {
  getAccess: (): string | undefined => kv.get(Keys.ACCESS_TOKEN) ?? undefined,

  getRefresh: (): string | undefined => kv.get(Keys.REFRESH_TOKEN) ?? undefined,

  setTokens: (accessToken: string, refreshToken: string) => {
    kv.set(Keys.ACCESS_TOKEN, accessToken);
    kv.set(Keys.REFRESH_TOKEN, refreshToken);
  },

  clearAll: () => {
    kv.remove(Keys.ACCESS_TOKEN);
    kv.remove(Keys.REFRESH_TOKEN);
    kv.remove(Keys.USER);
  },

  /** The profile seen last, to open the app without a connection. */
  getUser: (): User | null => {
    try {
      return userSchema.parse(JSON.parse(kv.get(Keys.USER) ?? ''));
    } catch {
      return null;
    }
  },

  setUser: (user: User) => {
    kv.set(Keys.USER, JSON.stringify(userSchema.parse(user)));
  },

  getRememberMe: (): boolean => kv.get(Keys.REMEMBER_ME) !== 'false',

  setRememberMe: (value: boolean) => {
    kv.set(Keys.REMEMBER_ME, String(value));
  },

  getBiometricEnabled: (): boolean => kv.get(Keys.BIOMETRIC_ENABLED) === 'true',

  setBiometricEnabled: (value: boolean) => {
    kv.set(Keys.BIOMETRIC_ENABLED, String(value));
  },

  getPushEnabled: (): boolean => kv.get(Keys.PUSH_ENABLED) === 'true',

  setPushEnabled: (value: boolean) => {
    kv.set(Keys.PUSH_ENABLED, String(value));
  },

  /** The address that the backend sends notifications to, once it knows it. */
  getPushToken: (): string | null => kv.get(Keys.PUSH_TOKEN),

  setPushToken: (token: string | null) => {
    if (token) kv.set(Keys.PUSH_TOKEN, token);
    else kv.remove(Keys.PUSH_TOKEN);
  },
};
