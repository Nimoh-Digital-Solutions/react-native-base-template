import { useMutation } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SignInResponse } from '@shared/types/user';
import type { AuthStackParams } from '@/navigation/types';
import { finishSignIn } from '../utils/signIn';

/**
 * Sign in with `request`, for example `authApi.login`. Opens the TwoFactor screen when
 * the account needs a code. RootNavigator opens the app when the user is signed in.
 */
export function useSignIn<Input>(request: (input: Input) => Promise<SignInResponse>) {
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParams>>();

  return useMutation({
    mutationFn: async (input: Input) => finishSignIn(await request(input)),
    onSuccess: (challenge) => {
      if (challenge) {
        navigation.navigate('TwoFactor', { challengeToken: challenge.challenge_token });
      }
    },
  });
}
