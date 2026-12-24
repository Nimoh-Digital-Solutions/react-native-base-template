import { z } from 'zod';

/** What nimoh-be-django-base answers. The types in `types/user.ts` come from here. */

/** Numbers too, for projects whose user model does not use a UUID. */
const idSchema = z.union([z.string(), z.number()]).transform(String);

/** The user in the answer to a sign-in. */
export const loginUserSchema = z.object({
  id: idSchema,
  email: z.string(),
  username: z.string().optional(),
  first_name: z.string(),
  last_name: z.string(),
  email_verified: z.boolean().optional(),
});

/** `GET /auth/me/`. Role and avatar depend on the user model of the project. */
export const userSchema = loginUserSchema.extend({
  role: z.string().nullish().transform((role) => role || null),
  avatar: z.string().nullish(),
});

export const loginResponseSchema = z.object({
  access_token: z.string(),
  /** Only for apps. Browsers get a cookie. */
  refresh_token: z.string().optional(),
  token_type: z.string(),
  expires_in: z.number(),
  user: loginUserSchema,
});

/** `202`: the password is right, and the account also needs a code. */
export const twoFactorChallengeSchema = z.object({
  two_factor_required: z.literal(true),
  challenge_token: z.string(),
  expires_in: z.number(),
});

/** Password, Google and email-link sign-in all answer with one of these two. */
export const signInResponseSchema = z.union([twoFactorChallengeSchema, loginResponseSchema]);

export const registerResponseSchema = z.object({
  message: z.string(),
  user_id: idSchema,
  email: z.string(),
});

export const tokenRefreshResponseSchema = z.object({
  access_token: z.string(),
  /** A new one every time: each refresh token works once. */
  refresh_token: z.string().optional(),
  expires_in: z.number().optional(),
});
