/**
 * @file api.ts
 * @description The one connection to our server. Adds the sign-in token, and renews it quietly
 * when it runs out, so nobody is signed out in the middle of their work.
 */
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { SESSION_ENDED, session } from './session';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const { token } = session;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let renewing: Promise<string> | null = null;

/**
 * Gets a new sign-in token. A renewal works only once, so requests that fail together share one,
 * and other tabs wait their turn and use the token this one saved.
 */
function renewSession(failedToken: string | null): Promise<string> {
  const renew = async () => {
    const saved = session.token;
    if (saved && saved !== failedToken) return saved;
    const res = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {}, { withCredentials: true });
    const token: string = res.data.data.accessToken;
    session.token = token;
    return token;
  };
  renewing ??= (navigator.locks ? navigator.locks.request('schoolhub-renew', renew) : renew()).finally(() => {
    renewing = null;
  }) as Promise<string>;
  return renewing;
}

/** Signing in, renewing and signing out answer 401 for their own reasons. */
const OWN_ANSWER = /\/auth\/(login|refresh-token|logout|register-school)/;

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const request = error.config as (InternalAxiosRequestConfig & { renewed?: boolean }) | undefined;
  if (error.response?.status !== 401 || !request || OWN_ANSWER.test(request.url ?? '')) throw error;

  if (!request.renewed) {
    request.renewed = true;
    const failedToken = String(request.headers.Authorization ?? '').replace('Bearer ', '') || null;
    try {
      await renewSession(failedToken);
    } catch (renewError) {
      // Only a refusal ends the session. A busy server or a lost connection does not
      const status = axios.isAxiosError(renewError) ? renewError.response?.status : undefined;
      if (status === 401 || status === 403) endSession();
      throw renewError;
    }
    return api(request);
  }
  endSession();
  throw error;
});

function endSession() {
  session.clear();
  window.dispatchEvent(new Event(SESSION_ENDED));
}

/** The server's own explanation, or a plain one when it gave none. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (typeof error === 'string') return error;
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
    if (message) return message;
    if (!error.response) return 'Could not reach the server. Check your connection and try again.';
  }
  return fallback;
}
