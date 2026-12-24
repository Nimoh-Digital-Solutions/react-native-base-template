import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ShieldCheck } from 'lucide-react-native';

import { twoFactorSchema, type TwoFactorInput } from '@shared/schemas/auth.schema';
import type { AuthStackParams } from '@/navigation/types';
import { spacing, typography } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import { errorMessage } from '@/services/apiErrors';
import { authApi } from '../api/auth.api';
import { AuthButton } from '../components/AuthButton';
import { AuthInput } from '../components/AuthInput';
import { AuthScreenWrapper } from '../components/AuthScreenWrapper';
import { useSignIn } from '../hooks/useSignIn';
import { fieldError } from '../utils/fieldError';

/** Second step of signing in, for accounts with two-factor authentication. */
export function TwoFactorScreen() {
  const c = useColors();
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AuthStackParams>>();
  const { challengeToken } = useRoute<RouteProp<AuthStackParams, 'TwoFactor'>>().params;
  const verify = useSignIn(authApi.verifyTwoFactor);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TwoFactorInput>({
    resolver: zodResolver(twoFactorSchema),
    defaultValues: { code: '' },
  });

  const onSubmit = handleSubmit(({ code }) => {
    verify.mutate(
      { challengeToken, code },
      { onError: (error) => setError('code', { message: errorMessage(error) }) },
    );
  });

  return (
    <AuthScreenWrapper>
      <Text style={[s.title, { color: c.text.primary }]} accessibilityRole="header">
        {t('auth.twoFactor.title')}
      </Text>
      <Text style={[s.subtitle, { color: c.text.secondary }]}>{t('auth.twoFactor.subtitle')}</Text>

      <Controller
        control={control}
        name="code"
        render={({ field: { onChange, onBlur, value } }) => (
          <AuthInput
            label={t('auth.twoFactor.code')}
            icon={ShieldCheck}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            // iOS and Android fill in the code of a message or password manager
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            onChangeText={onChange}
            onBlur={onBlur}
            value={value}
            error={fieldError(t, errors.code)}
            accessibilityLabel={t('auth.twoFactor.code')}
          />
        )}
      />

      <AuthButton
        label={t('auth.twoFactor.submit')}
        onPress={onSubmit}
        loading={verify.isPending}
      />
      <AuthButton
        variant="outline"
        label={t('auth.forgotPassword.backToSignIn')}
        onPress={() => navigation.navigate('Login')}
      />
    </AuthScreenWrapper>
  );
}

const s = StyleSheet.create({
  title: { ...typography.title, marginTop: spacing.xl, marginBottom: spacing.sm },
  subtitle: { ...typography.subtitle, marginBottom: spacing.lg },
});
