import type { LinkingOptions } from '@react-navigation/native';
import type { RootStackParams } from './types';

export const linking: LinkingOptions<RootStackParams> = {
  prefixes: ['{{PROJECT_SLUG}}://'],
  config: {
    screens: {
      Auth: {
        screens: {
          Welcome: 'welcome',
          Login: 'login',
          Register: 'register',
          ForgotPassword: 'forgot-password',
          // The links in emails, see MOBILE_APP_SCHEME in the backend
          Verified: 'auth/verified',
          VerifyError: 'auth/verify-error',
        },
      },
      MainTabs: {
        screens: {
          Home: 'home',
          Settings: 'settings',
        },
      },
    },
  },
};
