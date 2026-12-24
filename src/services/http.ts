import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import i18next from 'i18next';
import { API_URL } from '@/lib/apiUrl';
import { certPinningReady } from '@/lib/certPinning';
import { tokenStorage } from '@/lib/storage';
import { addBreadcrumb } from '@/lib/sentry';
import { showErrorToast } from '@/components/Toast';
import { refreshTokens, SessionEndedError } from './session';

const defaults = {
  baseURL: API_URL,
  timeout: 30_000,
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Type': 'mobile',
  },
};

/** For requests without a session, such as signing in. Errors go to the caller only. */
export const publicHttp = axios.create(defaults);

/** For everything else. Adds the token, and gets a new one when it has expired. */
export const http = axios.create(defaults);

// ─── Server health ───────────────────────────────────────────────────────────

const CIRCUIT_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 30_000;

let consecutiveServerErrors = 0;
let circuitOpenUntil = 0;

type CircuitListener = (degraded: boolean) => void;
const circuitListeners = new Set<CircuitListener>();

function notifyCircuitListeners(degraded: boolean) {
  circuitListeners.forEach((fn) => fn(degraded));
}

function recordServerError() {
  consecutiveServerErrors++;
  if (consecutiveServerErrors >= CIRCUIT_THRESHOLD && Date.now() >= circuitOpenUntil) {
    circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
    addBreadcrumb('circuit-breaker', 'Circuit opened — server appears degraded', {
      errors: consecutiveServerErrors,
    });
    notifyCircuitListeners(true);
    setTimeout(() => {
      notifyCircuitListeners(false);
    }, CIRCUIT_COOLDOWN_MS);
  }
}

function recordSuccess() {
  if (consecutiveServerErrors > 0) {
    consecutiveServerErrors = 0;
    if (Date.now() < circuitOpenUntil) {
      circuitOpenUntil = 0;
      notifyCircuitListeners(false);
    }
  }
}

export function isServerDegraded(): boolean {
  return Date.now() < circuitOpenUntil;
}

export function subscribeCircuit(fn: CircuitListener): () => void {
  circuitListeners.add(fn);
  return () => { circuitListeners.delete(fn); };
}

// ─── Requests ────────────────────────────────────────────────────────────────

type RequestConfig = InternalAxiosRequestConfig & { _refreshed?: boolean; _retryCount?: number };

const MAX_RATE_LIMIT_RETRIES = 2;
/** The server can ask for an hour. Nobody waits that long for a button. */
const MAX_RATE_LIMIT_WAIT_S = 5;

publicHttp.interceptors.request.use(async (config) => {
  await certPinningReady();
  return config;
});

http.interceptors.request.use(async (config) => {
  await certPinningReady();
  const token = tokenStorage.getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => {
    recordSuccess();
    return response;
  },
  async (error: AxiosError) => {
    const request = error.config as RequestConfig | undefined;
    const status = error.response?.status;

    if (error.code === AxiosError.ECONNABORTED || error.code === AxiosError.ETIMEDOUT) {
      showErrorToast(i18next.t('errors.networkTimeout'));
      throw error;
    }
    if (status && status >= 500) {
      recordServerError();
      showErrorToast(i18next.t('errors.serverError'));
      throw error;
    }
    if (!request) throw error;

    if (status === 429) {
      const waitSeconds = Number(error.response?.headers['retry-after']) || 2;
      const retryCount = request._retryCount ?? 0;
      if (retryCount >= MAX_RATE_LIMIT_RETRIES || waitSeconds > MAX_RATE_LIMIT_WAIT_S) throw error;
      request._retryCount = retryCount + 1;
      await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
      return http(request);
    }

    if (status === 401 && !request._refreshed) {
      request._refreshed = true;
      // Another request may have refreshed the token while this one was on its way
      const sent = request.headers.Authorization;
      if (sent === `Bearer ${tokenStorage.getAccess()}`) {
        try {
          await refreshTokens();
        } catch (refreshError) {
          // Unreachable server: the session may still be fine, so keep it
          throw refreshError instanceof SessionEndedError ? error : refreshError;
        }
      }
      return http(request);
    }

    throw error;
  },
);
