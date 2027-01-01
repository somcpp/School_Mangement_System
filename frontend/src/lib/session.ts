/**
 * @file session.ts
 * @description What the browser remembers about who is signed in.
 */

const TOKEN = 'schoolhub_token';
const USER = 'schoolhub_user';

/** Fired when the session can't be renewed, so the app can go to the sign-in page. */
export const SESSION_ENDED = 'schoolhub:session-ended';

export const session = {
  get token() {
    return localStorage.getItem(TOKEN);
  },
  set token(value: string | null) {
    if (value) localStorage.setItem(TOKEN, value);
    else localStorage.removeItem(TOKEN);
  },
  readUser<T>(): T | null {
    try {
      return JSON.parse(localStorage.getItem(USER) ?? 'null') as T | null;
    } catch {
      return null;
    }
  },
  saveUser(user: unknown) {
    localStorage.setItem(USER, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(USER);
  },
};
