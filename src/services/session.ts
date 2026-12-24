import axios from 'axios';
import { tokenRefreshResponseSchema } from '@shared/schemas/user.schema';
import { API_URL } from '@/lib/apiUrl';
import { certPinningReady } from '@/lib/certPinning';
import { tokenStorage } from '@/lib/storage';
import { addBreadcrumb } from '@/lib/sentry';

/** The server refused the refresh token, so the user has to sign in again. */
export class SessionEndedError extends Error {
  name = 'SessionEndedError';
}

const endListeners = new Set<() => void>();
let refreshing: Promise<string> | null = null;

/** Called when the server ends the session. */
export function onSessionEnded(fn: () => void): () => void {
  endListeners.add(fn);
  return () => { endListeners.delete(fn); };
}

/**
 * Get new tokens and return the access token.
 *
 * Every part of the app must use this: a refresh token works once, and the backend
 * ends the session when it sees one twice. So there is only one request at a time.
 *
 * Throws `SessionEndedError` when the session is over, or the network error when the
 * server can't be reached, in which case the session is kept.
 */
export function refreshTokens(): Promise<string> {
  refreshing ??= requestTokens().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function requestTokens(): Promise<string> {
  const refreshToken = tokenStorage.getRefresh();
  if (!refreshToken) throw endSession('no refresh token');

  await certPinningReady();
  try {
    const { data } = await axios.post(`${API_URL}/auth/mobile/token/refresh/`, {}, {
      timeout: 30_000,
      headers: { 'X-Client-Type': 'mobile', 'X-Refresh-Token': refreshToken },
    });
    const tokens = tokenRefreshResponseSchema.parse(data);
    // Signed out, or in as somebody else, in the meantime
    if (tokenStorage.getRefresh() !== refreshToken) throw new SessionEndedError();
    tokenStorage.setTokens(tokens.access_token, tokens.refresh_token ?? refreshToken);
    return tokens.access_token;
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    if (status === 400 || status === 401 || status === 403) throw endSession(`status ${status}`);
    throw error;
  }
}

function endSession(reason: string): SessionEndedError {
  addBreadcrumb('auth', 'Session ended', { reason });
  endListeners.forEach((fn) => fn());
  return new SessionEndedError(reason);
}
