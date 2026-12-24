import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import i18next from 'i18next';
import * as LocalAuthentication from 'expo-local-authentication';

/** Check that the owner of the phone is there. Without a fingerprint, the device code works too. */
export function useBiometric() {
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()])
      .then(([hasHardware, isEnrolled]) => setIsBiometricAvailable(hasHardware && isEnrolled))
      .catch(() => setIsBiometricAvailable(false));
  }, []);

  const authenticate = useCallback(async (promptMessage: string): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: i18next.t('common.cancel'),
        disableDeviceFallback: false,
      });
      return result.success;
    } catch {
      return false;
    }
  }, []);

  return { isBiometricAvailable, authenticate };
}
