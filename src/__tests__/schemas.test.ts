import {
  changePasswordSchema,
  loginSchema,
  registerBaseSchema,
  signInResponseSchema,
  tokenRefreshResponseSchema,
  userSchema,
} from '@shared/index';
import { getStrength } from '@/features/auth/components/PasswordStrengthIndicator';

const PASSWORD = 'correct horse battery';
const registration = {
  username: 'ada',
  first_name: '',
  last_name: '',
  email: ' ada@example.com ',
  password: PASSWORD,
  password_confirm: PASSWORD,
  privacy_policy_accepted: true,
  terms_of_service_accepted: true,
};

function messages(result: { error?: { issues: { message: string }[] } }) {
  return result.error?.issues.map((i) => i.message) ?? [];
}

describe('registration', () => {
  it('accepts what the backend accepts', () => {
    expect(registerBaseSchema.parse(registration)).toEqual({ ...registration, email: 'ada@example.com' });
  });

  it.each([
    [{ password: 'Short-1234!', password_confirm: 'Short-1234!' }, 'validation.passwordTooShort'],
    [{ password_confirm: 'other' }, 'validation.passwordsDiffer'],
    [{ username: 'a b' }, 'validation.usernameCharacters'],
    [{ username: 'a@b' }, 'validation.usernameCharacters'],
    [{ email: 'nope' }, 'validation.emailInvalid'],
    [{ terms_of_service_accepted: false }, 'validation.acceptTerms'],
  ])('refuses %j', (change, message) => {
    expect(messages(registerBaseSchema.safeParse({ ...registration, ...change }))).toContain(message);
  });
});

it('lets people with an old, short password sign in', () => {
  expect(loginSchema.safeParse({ email_or_username: 'ada', password: 'short' }).success).toBe(true);
});

it('uses the field names of the backend to change a password', () => {
  const input = { current_password: 'old', new_password: PASSWORD, new_password_confirm: PASSWORD };
  expect(changePasswordSchema.parse(input)).toEqual(input);
});

describe('answers of the backend', () => {
  const user = { id: 7, email: 'a@example.com', username: 'a', first_name: '', last_name: '' };

  it('accepts any role, or none', () => {
    expect(userSchema.parse({ ...user, role: 'teacher' }).role).toBe('teacher');
    expect(userSchema.parse({ ...user, role: null }).role).toBeNull();
    expect(userSchema.parse(user)).toMatchObject({ id: '7', role: null });
  });

  it('tells a sign-in from a request for a code', () => {
    const challenge = { two_factor_required: true, challenge_token: 'x', expires_in: 300 };
    expect(signInResponseSchema.parse(challenge)).toEqual(challenge);
    const tokens = { access_token: 'a', refresh_token: 'r', token_type: 'Bearer', expires_in: 900, user };
    expect(signInResponseSchema.parse(tokens)).toMatchObject({ access_token: 'a' });
  });

  it('reads refreshed tokens', () => {
    const body = { access: 'a', access_token: 'a', refresh: 'r', refresh_token: 'r', expires_in: 900 };
    expect(tokenRefreshResponseSchema.parse(body)).toMatchObject({ access_token: 'a', refresh_token: 'r' });
  });
});

it.each([
  ['short', 'weak'],
  ['aaaaaaaaaaaaaaaa', 'weak'],
  ['abcdefghijkl', 'medium'],
  ['correct horse battery', 'strong'],
])('rates the password %s as %s', (password, strength) => {
  expect(getStrength(password)).toBe(strength);
});
