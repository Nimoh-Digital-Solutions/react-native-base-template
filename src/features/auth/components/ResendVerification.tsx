import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail } from 'lucide-react-native';

import { forgotPasswordSchema, type ForgotPasswordInput } from '@shared/schemas/auth.schema';
import { showErrorToast, showSuccessToast } from '@/components/Toast';
import { errorMessage } from '@/services/apiErrors';
import { authApi } from '../api/auth.api';
import { fieldError } from '../utils/fieldError';
import { AuthButton } from './AuthButton';
import { AuthInput } from './AuthInput';

/** Send the verification email again. Asks for the address when we don't know it. */
export function ResendVerification({ email }: { email: string }) {
  const { t } = useTranslation();
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email },
  });
  const resend = useMutation({
    mutationFn: authApi.resendVerification,
    onSuccess: () => showSuccessToast(t('auth.verifyEmail.resent')),
    onError: (error) => showErrorToast(errorMessage(error)),
  });

  return (
    <View style={s.container}>
      {!email && (
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <AuthInput
              label={t('auth.register.email')}
              icon={Mail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              onChangeText={onChange}
              onBlur={onBlur}
              value={value}
              error={fieldError(t, errors.email)}
              accessibilityLabel={t('auth.register.email')}
            />
          )}
        />
      )}
      <AuthButton
        variant="outline"
        label={t('auth.verifyEmail.resend')}
        disabled={resend.isPending}
        onPress={handleSubmit((data) => resend.mutate(data))}
      />
    </View>
  );
}

const s = StyleSheet.create({ container: { alignSelf: 'stretch' } });
