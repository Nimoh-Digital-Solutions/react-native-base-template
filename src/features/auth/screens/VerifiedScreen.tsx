import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { AuthStackParams } from '@/navigation/types';
import { authApi } from '../api/auth.api';
import { AuthButton } from '../components/AuthButton';
import { StatusScreen } from '../components/StatusScreen';
import { useSignIn } from '../hooks/useSignIn';

/**
 * Where the link in the verification email ends. Its token signs the user in, once.
 * When that fails, the address is still confirmed, so the user can sign in.
 */
export function VerifiedScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParams>>();
  const token = useRoute<RouteProp<AuthStackParams, 'Verified'>>().params?.exchange_token;
  const { mutate, isPending } = useSignIn(authApi.exchangeToken);

  useEffect(() => {
    if (token) mutate(token);
  }, [token, mutate]);

  return (
    <StatusScreen
      kind="success"
      title={t('auth.verified.successTitle')}
      message={t('auth.verified.successMessage')}
    >
      <AuthButton
        label={t('auth.verifyEmail.goToLogin')}
        loading={isPending}
        onPress={() => navigation.navigate('Login')}
      />
    </StatusScreen>
  );
}
