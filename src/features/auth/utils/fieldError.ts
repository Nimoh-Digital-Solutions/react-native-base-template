import type { TFunction } from 'i18next';
import type { FieldError } from 'react-hook-form';
import { PASSWORD_MIN_LENGTH } from '@shared/schemas/auth.schema';

/** The text under a field. Our schemas give a translation key, the server gives text. */
export function fieldError(t: TFunction, error: FieldError | undefined): string | undefined {
  const message = error?.message;
  return message?.startsWith('validation.') ? t(message, { min: PASSWORD_MIN_LENGTH }) : message;
}
