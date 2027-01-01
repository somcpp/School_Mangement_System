import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, errorMessage } from './api';
import { SESSION_ENDED, session } from './session';

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown = {}) => {
  const response = { status, data, config, headers: {}, statusText: '' };
  return status < 400 ? Promise.resolve(response) : Promise.reject(new AxiosError('failed', '', config, {}, response));
};

describe('staying signed in', () => {
  const ended = vi.fn();
  const renew = vi.spyOn(axios, 'post');

  beforeEach(() => {
    vi.clearAllMocks();
    session.token = 'old';
    session.saveUser({ id: 'u1' });
    window.addEventListener(SESSION_ENDED, ended);
    // The server accepts only the new token
    api.defaults.adapter = (config) => answer(config, config.headers.Authorization === 'Bearer new' ? 200 : 401);
    renew.mockResolvedValue({ data: { data: { accessToken: 'new' } } });
  });
  afterEach(() => window.removeEventListener(SESSION_ENDED, ended));

  it('renews once for several requests, and each of them succeeds', async () => {
    const results = await Promise.all([api.get('/a'), api.get('/b'), api.post('/c', { x: 1 })]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(renew).toHaveBeenCalledTimes(1);
    expect(session.token).toBe('new');
    expect(ended).not.toHaveBeenCalled();
  });

  it('uses a token another tab already renewed', async () => {
    api.defaults.adapter = (config) => {
      if (config.headers.Authorization === 'Bearer new') return answer(config, 200);
      session.token = 'new';
      return answer(config, 401);
    };
    expect((await api.get('/a')).status).toBe(200);
    expect(renew).not.toHaveBeenCalled();
  });

  it('ends the session when the server refuses to renew it', async () => {
    renew.mockImplementation(() => answer({} as never, 401) as never);
    await expect(api.get('/a')).rejects.toThrow();
    expect(ended).toHaveBeenCalledTimes(1);
    expect(session.token).toBeNull();
    expect(session.readUser()).toBeNull();
  });

  it('keeps the person signed in when the connection drops or the server is busy', async () => {
    renew.mockRejectedValueOnce(new AxiosError('Network Error'));
    await expect(api.get('/a')).rejects.toThrow();
    renew.mockImplementationOnce(() => answer({} as never, 503) as never);
    await expect(api.get('/a')).rejects.toThrow();
    expect(ended).not.toHaveBeenCalled();
    expect(session.token).toBe('old');
  });

  it('does not try to renew after a wrong password', async () => {
    await expect(api.post('/auth/login', {})).rejects.toThrow();
    expect(renew).not.toHaveBeenCalled();
    expect(ended).not.toHaveBeenCalled();
  });
});

describe('errorMessage', () => {
  it("prefers the server's own words", async () => {
    const refused = await answer({} as never, 409, { error: { message: 'Roll number is taken' } }).catch((e) => e);
    expect(errorMessage(refused, 'Could not save')).toBe('Roll number is taken');
    expect(errorMessage(new AxiosError('Network Error'))).toContain('Could not reach the server');
    expect(errorMessage(new Error('x is undefined'), 'Could not save')).toBe('Could not save');
  });
});
