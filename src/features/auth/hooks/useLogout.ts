import { useMutation } from '@tanstack/react-query';
import { resetAnalytics } from '@/lib/analytics';
import { tokenStorage } from '@/lib/storage';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/authStore';

export function useLogout() {
  return useMutation({
    mutationFn: async () => {
      const refreshToken = tokenStorage.getRefresh();
      // Don't wait for the server: signing out has to work without a connection
      if (refreshToken) void authApi.logout(refreshToken);
      resetAnalytics();
      useAuthStore.getState().logout();
    },
    // React Query would hold it back while offline
    networkMode: 'always',
  });
}
