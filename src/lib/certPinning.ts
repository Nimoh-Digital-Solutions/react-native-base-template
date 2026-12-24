import { Platform } from 'react-native';
import { API_URL } from '@/lib/apiUrl';
import { captureException } from '@/lib/sentry';

/**
 * Optional: accept only certificates with a known public key from the backend, so that
 * a false certificate can't be used to read the traffic. The README says how to set it up.
 *
 * It covers requests made with fetch and axios. It is off in development.
 */
const PINS = process.env.EXPO_PUBLIC_SSL_PINS;

export function parsePins(value: string | undefined): string[] {
  const pins: unknown = JSON.parse(value?.trim() || '[]');
  if (!Array.isArray(pins) || pins.some((pin) => typeof pin !== 'string')) {
    throw new Error('EXPO_PUBLIC_SSL_PINS must be a JSON list of texts');
  }
  return pins;
}

export async function startPinning(pinList: string | undefined, apiUrl: string): Promise<void> {
  const pins = parsePins(pinList);
  if (pins.length === 0) return;
  const host = apiUrl.replace(/^https?:\/\//, '').replace(/[:/].*$/, '');
  const { initializeSslPinning } = await import('react-native-ssl-public-key-pinning');
  await initializeSslPinning({ [host]: { publicKeyHashes: pins } });
}

let ready: Promise<void> | null = null;

/**
 * Wait for this before each request. It fails when pins are set but can't be used: an
 * app that promises to check the certificate must not go on without doing it.
 */
export function certPinningReady(): Promise<void> {
  if (__DEV__ || Platform.OS === 'web') return Promise.resolve();
  ready ??= startPinning(PINS, API_URL).catch((error: unknown) => {
    captureException(error, { context: 'certPinning' });
    throw error;
  });
  return ready;
}
