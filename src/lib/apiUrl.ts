/**
 * Address of the backend, for example https://api.example.com/api/v1.
 *
 * A released app must have a real one: without it, it would call the user's own
 * phone, and over http anybody on the same network could read the tokens.
 */
export function resolveApiUrl(url: string | undefined, isDev: boolean): string {
  const trimmed = url?.trim().replace(/\/+$/, '');
  if (isDev) return trimmed || 'http://localhost:8000/api/v1';
  if (!trimmed?.startsWith('https://')) {
    throw new Error(
      `EXPO_PUBLIC_API_URL must be an https address in a release build, got "${trimmed ?? ''}". Set it in eas.json.`,
    );
  }
  return trimmed;
}

export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL, __DEV__);

/** wss://api.example.com */
export const WS_ORIGIN = API_URL.replace(/\/api(\/v\d+)?$/, '').replace(/^http/, 'ws');
