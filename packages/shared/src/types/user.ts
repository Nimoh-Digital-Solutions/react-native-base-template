import type { z } from 'zod';
import type {
  loginResponseSchema,
  loginUserSchema,
  registerResponseSchema,
  tokenRefreshResponseSchema,
  twoFactorChallengeSchema,
  userSchema,
} from '../schemas/user.schema';

export type LoginUser = z.infer<typeof loginUserSchema>;
export type User = z.infer<typeof userSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type TwoFactorChallenge = z.infer<typeof twoFactorChallengeSchema>;
export type SignInResponse = LoginResponse | TwoFactorChallenge;
export type RegisterResponse = z.infer<typeof registerResponseSchema>;
export type AuthTokens = z.infer<typeof tokenRefreshResponseSchema>;
