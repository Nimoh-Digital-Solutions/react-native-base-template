import { http } from '@/services/http';
import { refreshTokens, SessionEndedError } from '@/services/session';
import { tokenStorage } from '@/lib/storage';
import { restoreSession } from '@/features/auth/hooks/useRestoreSession';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { mockServer } from '@/test-utils/server';

const ME = { id: '1', email: 'ada@example.com', first_name: 'Ada', last_name: '', role: null };
const NEW_TOKENS = {
  status: 200,
  data: { access: 'new', access_token: 'new', refresh: 'r2', refresh_token: 'r2', expires_in: 900 },
};

/** Accepts the access token "new" and the refresh token "r1", each as the backend does. */
function server(refresh: () => ReturnType<Parameters<typeof mockServer>[0]> = () => NEW_TOKENS) {
  return mockServer(({ url, headers }) => {
    if (url === '/auth/mobile/token/refresh/') return refresh();
    if (url === '/auth/logout/') return { status: 200 };
    return headers.Authorization === 'Bearer new' ? { status: 200, data: ME } : { status: 401 };
  });
}

const refreshes = (requests: ReturnType<typeof mockServer>) =>
  requests.filter((r) => r.url === '/auth/mobile/token/refresh/');

beforeEach(() => {
  useAuthStore.setState({ user: ME, isAuthenticated: true, isHydrated: false });
  tokenStorage.setTokens('old', 'r1');
  tokenStorage.setRememberMe(true);
});

it('refreshes once for requests that fail together, and repeats them', async () => {
  const requests = server();
  const answers = await Promise.all([http.get('/a/'), http.get('/b/'), refreshTokens()]);

  expect(answers[0].data).toEqual(ME);
  expect(refreshes(requests)).toHaveLength(1);
  expect(refreshes(requests)[0]).toMatchObject({ headers: { 'X-Refresh-Token': 'r1' } });
  expect(refreshes(requests)[0]!.headers).not.toHaveProperty('Authorization');
  expect(tokenStorage.getAccess()).toBe('new');
  expect(tokenStorage.getRefresh()).toBe('r2');
});

it('signs out when the server refuses the refresh token', async () => {
  server(() => ({ status: 401 }));
  await expect(http.get('/a/')).rejects.toMatchObject({ response: { status: 401 } });
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  expect(tokenStorage.getRefresh()).toBeUndefined();
});

it.each([['offline' as const], [{ status: 503 }]])('keeps the session when the server fails: %j', async (answer) => {
  server(() => answer);
  await expect(http.get('/a/')).rejects.toThrow();
  expect(useAuthStore.getState().isAuthenticated).toBe(true);
  expect(tokenStorage.getRefresh()).toBe('r1');
});

it('does not bring back a session that the user ended meanwhile', async () => {
  server();
  const refresh = refreshTokens();
  useAuthStore.getState().logout();
  await expect(refresh).rejects.toThrow(SessionEndedError);
  expect(tokenStorage.getAccess()).toBeUndefined();
});

it('does not wait for a rate limit of an hour', async () => {
  const requests = mockServer(() => ({ status: 429, headers: { 'retry-after': '3600' } }));
  await expect(http.get('/a/')).rejects.toMatchObject({ response: { status: 429 } });
  expect(requests).toHaveLength(1);
});

describe('at the start of the app', () => {
  beforeEach(() => useAuthStore.setState({ user: null, isAuthenticated: false }));

  it('restores the session, with an expired token too', async () => {
    server();
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, isAuthenticated: true, user: ME });
  });

  it('opens without a connection', async () => {
    tokenStorage.setUser(ME);
    mockServer(() => 'offline');
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, isAuthenticated: true, user: ME });
    expect(tokenStorage.getRefresh()).toBe('r1');
  });

  it('shows the sign-in screen when the session has ended', async () => {
    tokenStorage.setUser(ME);
    server(() => ({ status: 401 }));
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, isAuthenticated: false, user: null });
  });

  it('ends the session when the user did not want to stay signed in', async () => {
    tokenStorage.setRememberMe(false);
    const requests = server();
    await restoreSession();
    expect(useAuthStore.getState()).toMatchObject({ isHydrated: true, isAuthenticated: false });
    expect(tokenStorage.getRefresh()).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(requests).toMatchObject([{ url: '/auth/logout/', body: { refresh: 'r1' } }]);
  });
});
