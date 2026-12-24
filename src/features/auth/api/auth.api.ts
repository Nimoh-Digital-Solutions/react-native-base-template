import { http, publicHttp } from '@/services/http';
import { loginResponseSchema, userSchema, registerResponseSchema } from '@shared/schemas/user.schema';
import type { User, LoginResponse, RegisterResponse } from '@shared/types/user';
import type { LoginInput, RegisterBaseInput, ForgotPasswordInput, ChangePasswordInput } from '@shared/schemas/auth.schema';

export const authApi = {
  login: async (input: LoginInput): Promise<LoginResponse> => {
    const { data } = await publicHttp.post(
      '/auth/login/',
      { email_or_username: input.email_or_username, password: input.password },
    );
    const parsed = loginResponseSchema.parse(data);
    return parsed;
  },

  register: async (input: RegisterBaseInput): Promise<RegisterResponse> => {
    const { data } = await publicHttp.post('/auth/register/', input);
    return registerResponseSchema.parse(data);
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

  googleSignIn: async (idToken: string): Promise<LoginResponse> => {
    const { data } = await publicHttp.post(
      '/auth/mobile/google/',
      { id_token: idToken },
    );
    return loginResponseSchema.parse(data) as LoginResponse;
  },
};
