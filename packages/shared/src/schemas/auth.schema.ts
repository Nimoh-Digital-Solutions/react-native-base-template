import { z } from 'zod';

/**
 * The rules of nimoh-be-django-base for what users type. Messages are translation
 * keys: show them with `t(message)`.
 */

/** Django's `AUTH_PASSWORD_VALIDATORS` in new projects. The server also refuses common passwords. */
export const PASSWORD_MIN_LENGTH = 12;

const requiredText = (message: string) => z.string().trim().min(1, message);
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'validation.passwordTooShort')
  .max(128, 'validation.passwordTooLong');
const email = z.string().trim().pipe(z.email('validation.emailInvalid'));
const accepted = z.boolean().refine(Boolean, 'validation.acceptTerms');
const personName = z.string().trim().max(150, 'validation.tooLong');

export const loginSchema = z.object({
  email_or_username: requiredText('validation.credentialRequired'),
  // No minimum length: accounts can be older than today's rules
  password: z.string().min(1, 'validation.passwordRequired'),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Second step of signing in: a code of the authenticator app, or a backup code. */
export const twoFactorSchema = z.object({
  code: requiredText('validation.codeRequired'),
});

export type TwoFactorInput = z.infer<typeof twoFactorSchema>;

export const registerBaseSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(2, 'validation.usernameTooShort')
      .max(150, 'validation.tooLong')
      .regex(/^[^@\s]*$/, 'validation.usernameCharacters'),
    first_name: personName,
    last_name: personName,
    email,
    password: newPassword,
    password_confirm: z.string().min(1, 'validation.confirmPassword'),
    privacy_policy_accepted: accepted,
    terms_of_service_accepted: accepted,
  })
  .refine((data) => data.password === data.password_confirm, {
    message: 'validation.passwordsDiffer',
    path: ['password_confirm'],
  });

export type RegisterBaseInput = z.infer<typeof registerBaseSchema>;

export const forgotPasswordSchema = z.object({ email });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, 'validation.currentPasswordRequired'),
    new_password: newPassword,
    new_password_confirm: z.string().min(1, 'validation.confirmPassword'),
  })
  .refine((data) => data.new_password === data.new_password_confirm, {
    message: 'validation.passwordsDiffer',
    path: ['new_password_confirm'],
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
