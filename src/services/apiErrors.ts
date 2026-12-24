import axios from 'axios';
import i18next from 'i18next';

type Messages = Record<string, string>;

const FORM_WIDE = ['non_field_errors', 'detail', '__all__'];

function firstText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return firstText(value[0]);
  return undefined;
}

/** HTTP status of the answer, or undefined when the server did not answer. */
export function errorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/**
 * What the backend says is wrong, per field. `form` holds what is about no single
 * field. The body is Problem+JSON: `{ status, code, detail: "text" }`, or
 * `{ detail: { email: ["text"], non_field_errors: ["text"] } }`.
 */
export function serverMessages(error: unknown): { form?: string; fields: Messages } {
  const status = errorStatus(error);
  const body: unknown = axios.isAxiosError(error) ? error.response?.data : undefined;
  if (!status || status >= 500 || typeof body !== 'object' || body === null) return { fields: {} };

  const { detail } = body as { detail?: unknown };
  if (typeof detail === 'string') return { form: detail, fields: {} };

  const fields: Messages = {};
  let form: string | undefined;
  const source = typeof detail === 'object' && detail !== null ? detail : body;
  for (const [name, value] of Object.entries(source)) {
    const text = firstText(value);
    if (!text) continue;
    if (FORM_WIDE.includes(name)) form ??= text;
    else if (Array.isArray(value)) fields[name] = text;
  }
  return { form, fields };
}

/** An error whose message is meant for the user. */
export class UserFacingError extends Error {}

/** A text to show when a request failed. Prefers the reason that the server gives. */
export function errorMessage(error: unknown, fallback = i18next.t('errors.unknown')): string {
  if (error instanceof UserFacingError) return error.message;
  const status = errorStatus(error);
  if (!status && axios.isAxiosError(error)) return i18next.t('errors.network');
  if (status === 429) return i18next.t('errors.tooManyRequests');
  if (status && status >= 500) return i18next.t('errors.serverError');
  const { form, fields } = serverMessages(error);
  return form ?? Object.values(fields)[0] ?? fallback;
}
