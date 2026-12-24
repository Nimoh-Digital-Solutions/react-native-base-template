import type { SignInResponse, TwoFactorChallenge } from '@shared/types/user';
import { captureException } from '@/lib/sentry';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/authStore';

/**
 * Finish a sign-in, whichever way the user chose. Returns the challenge when the
 * account also needs a two-factor code; the app shows the TwoFactor screen then.
 */
export async function finishSignIn(response: SignInResponse): Promise<TwoFactorChallenge | null> {
  if ('two_factor_required' in response) return response;

  const { setAuth, setUser } = useAuthStore.getState();
  setAuth(response.user, response.access_token, response.refresh_token);
  try {
    setUser(await authApi.getMe());
  } catch (error) {
    // The user is signed in with the short profile of the answer
    captureException(error, { context: 'finishSignIn.getMe' });
  }
  return null;
}
