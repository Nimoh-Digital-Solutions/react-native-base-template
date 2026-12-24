import { useEffect } from 'react';
import { captureException } from '@/lib/sentry';
import { tokenStorage } from '@/lib/storage';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/authStore';

/**
 * Continue the session of last time when the app starts.
 *
 * Without a connection the app opens with the profile it saw last. Only the server
 * can end the session, through `onSessionEnded` in the auth store.
 */
export async function restoreSession(): Promise<void> {
  const { logout, setUser, setHydrated } = useAuthStore.getState();
  try {
    const refreshToken = tokenStorage.getRefresh();
    if (!refreshToken) return;

    if (!tokenStorage.getRememberMe()) {
      void authApi.logout(refreshToken);
      logout();
      return;
    }

    const lastUser = tokenStorage.getUser();
    if (lastUser) useAuthStore.setState({ user: lastUser, isAuthenticated: true });

    const user = await authApi.getMe();
    setUser(user);
    useAuthStore.setState({ isAuthenticated: true });
  } catch (error) {
    captureException(error, { context: 'restoreSession' });
  } finally {
    setHydrated();
  }
}

export function useRestoreSession() {
  useEffect(() => {
    void restoreSession();
  }, []);
}
