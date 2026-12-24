import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { AuthStackParams } from '@/navigation/types';
import { AuthButton } from '../components/AuthButton';
import { StatusScreen } from '../components/StatusScreen';

/** Where an old link in a verification email ends. */
export function VerifyErrorScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParams>>();

  return (
    <StatusScreen
      kind="error"
      title={t('auth.verified.errorTitle')}
      message={t('auth.verified.expiredOrInvalid')}
    >
      <AuthButton
        label={t('auth.verifyEmail.newLink')}
        onPress={() => navigation.navigate('VerificationPending', {})}
      />
      <AuthButton
        variant="outline"
        label={t('auth.verifyEmail.goToLogin')}
        onPress={() => navigation.navigate('Login')}
      />
    </StatusScreen>
  );
}
