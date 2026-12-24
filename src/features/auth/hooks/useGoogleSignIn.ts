import { useCallback } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';
import i18next from 'i18next';
import { showErrorToast } from '@/components/Toast';
import { errorMessage, UserFacingError } from '@/services/apiErrors';
import { authApi } from '../api/auth.api';
import { useSignIn } from './useSignIn';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

/**
 * False without the client IDs, or in Expo Go, which does not contain Google's code.
 * The button is hidden then.
 */
export const isGoogleSignInAvailable =
  Platform.OS !== 'web' &&
  Boolean(WEB_CLIENT_ID) &&
  // iOS shows a red error screen without it
  (Platform.OS !== 'ios' || Boolean(IOS_CLIENT_ID)) &&
  TurboModuleRegistry.get('RNGoogleSignin') !== null;

function loadGoogle() {
  // A plain import would crash in Expo Go
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

/** Google's token for our backend, or null when the user closed the window. */
async function askGoogle(): Promise<string | null> {
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = loadGoogle();
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, iosClientId: IOS_CLIENT_ID || undefined });
  try {
    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    }
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    if (!response.data.idToken) throw new Error('Google gave no ID token');
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new UserFacingError(i18next.t('auth.login.googlePlayServicesRequired'));
      }
    }
    throw error;
  }
}

export function useGoogleSignIn() {
  const { mutateAsync, isPending } = useSignIn(authApi.googleSignIn);

  const signIn = useCallback(async () => {
    try {
      const idToken = await askGoogle();
      if (idToken) await mutateAsync(idToken);
    } catch (error) {
      showErrorToast(errorMessage(error));
    }
  }, [mutateAsync]);

  return { signIn, isPending };
}
