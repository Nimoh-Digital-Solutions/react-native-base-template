import { http, publicHttp } from '@/services/http';
import { registerResponseSchema, signInResponseSchema, userSchema } from '@shared/schemas/user.schema';
import type { RegisterResponse, SignInResponse, User } from '@shared/types/user';
import type { LoginInput, RegisterBaseInput, ForgotPasswordInput, ChangePasswordInput } from '@shared/schemas/auth.schema';

export const authApi = {
  /** Password, Google and email-link sign-in can all ask for a two-factor code. */
  login: async (input: LoginInput): Promise<SignInResponse> => {
    const { data } = await publicHttp.post('/auth/login/', input);
    return signInResponseSchema.parse(data);
  },

  googleSignIn: async (idToken: string): Promise<SignInResponse> => {
    const { data } = await publicHttp.post('/auth/mobile/google/', { id_token: idToken });
    return signInResponseSchema.parse(data);
  },

  /** The token in the link of the verification email. */
  exchangeToken: async (exchangeToken: string): Promise<SignInResponse> => {
    const { data } = await publicHttp.post('/auth/exchange-token/', { exchange_token: exchangeToken });
    return signInResponseSchema.parse(data);
  },

  verifyTwoFactor: async (input: { challengeToken: string; code: string }): Promise<SignInResponse> => {
    const { data } = await publicHttp.post('/auth/2fa/verify/', {
      challenge_token: input.challengeToken,
      code: input.code,
    });
    return signInResponseSchema.parse(data);
  },

  register: async (input: RegisterBaseInput): Promise<RegisterResponse> => {
    const { data } = await publicHttp.post('/auth/register/', input);
    return registerResponseSchema.parse(data);
  },

  /** Always succeeds, so that nobody can find out who has an account. */
  resendVerification: async (input: { email: string }): Promise<void> => {
    await publicHttp.post('/auth/email/resend/', input);
  },

  logout: async (refreshToken: string): Promise<void> => {
    try {
      await publicHttp.post('/auth/logout/', { refresh: refreshToken });
    } catch {
      // Fire-and-forget: logout should succeed locally even if API call fails
    }
  },

  getMe: async (signal?: AbortSignal): Promise<User> => {
    const { data } = await http.get('/auth/me/', { signal });
    return userSchema.parse(data);
  },

  forgotPassword: async (input: ForgotPasswordInput): Promise<void> => {
    await publicHttp.post('/auth/password/reset/', input);
  },

  changePassword: async (input: ChangePasswordInput): Promise<void> => {
    await http.post('/auth/password/change/', input);
  },
};
