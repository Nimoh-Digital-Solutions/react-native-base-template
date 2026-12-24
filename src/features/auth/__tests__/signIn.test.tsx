import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { Linking } from 'react-native';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import ToastMessage from 'react-native-toast-message';
import { linking } from '@/navigation/linking';
import { RootNavigator } from '@/navigation/RootNavigator';
import { queryClient } from '@/lib/queryClient';
import { mockServer } from '@/test-utils/server';
import { useAuthStore } from '../stores/authStore';

const USER = { id: '1', email: 'ada@example.com', username: 'ada', first_name: 'Ada', last_name: '' };
const TOKENS = { access_token: 'a', refresh_token: 'r', token_type: 'Bearer', expires_in: 900, user: USER };
const CHALLENGE = { two_factor_required: true, challenge_token: 'chal', expires_in: 300, message: '' };

type Handler = Parameters<typeof mockServer>[0];

const server = (handler: Handler) =>
  mockServer((request) =>
    request.url === '/auth/me/' ? { status: 200, data: { ...USER, role: null } } : handler(request),
  );

const problem = (detail: unknown): ReturnType<Handler> => ({
  status: 400,
  data: { type: 'x', title: 'Bad Request', status: 400, detail },
});

/** The app, opened with a link in an email or on the first screen. */
function open(link: string | null = null) {
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(link && linking.prefixes[0] + link);
  render(
    <QueryClientProvider client={queryClient}>
      <NavigationContainer linking={linking}>
        <RootNavigator />
      </NavigationContainer>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Email or username'), 'ada');
  await user.type(screen.getByLabelText('Password'), 'pw');
  await user.press(screen.getByRole('button', { name: 'Sign in' }));
}

const toast = () => jest.mocked(ToastMessage.show).mock.lastCall?.[0]?.text1;
const isSignedIn = () => useAuthStore.getState().isAuthenticated;

jest.useFakeTimers();

beforeEach(() => {
  jest.mocked(ToastMessage.show).mockClear();
  useAuthStore.getState().logout();
  useAuthStore.setState({ isHydrated: false });
});

it('signs in', async () => {
  const requests = server(() => ({ status: 200, data: TOKENS }));
  await signIn(open('login'));
  expect(await screen.findByText('Hi, Ada')).toBeOnTheScreen();
  expect(requests[0]).toMatchObject({
    url: '/auth/login/',
    body: { email_or_username: 'ada', password: 'pw' },
    headers: { 'X-Client-Type': 'mobile' },
  });
});

it('asks for a code when the account needs one', async () => {
  const requests = server(({ url, body }) => {
    if (url === '/auth/login/') return { status: 202, data: CHALLENGE };
    return (body as { code: string }).code === '123456'
      ? { status: 200, data: TOKENS }
      : problem('Invalid code.');
  });
  const user = open('login');
  await signIn(user);

  const code = await screen.findByLabelText('Verification code');
  expect(isSignedIn()).toBe(false);
  await user.type(code, '999999');
  await user.press(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText('Invalid code.')).toBeOnTheScreen();

  await user.clear(code);
  await user.type(code, '123456');
  await user.press(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(isSignedIn()).toBe(true));
  expect(requests).toContainEqual(
    expect.objectContaining({
      url: '/auth/2fa/verify/',
      body: { challenge_token: 'chal', code: '123456' },
    }),
  );
});

it.each<[string, ReturnType<Handler>, string]>([
  ['the reason of the server', problem({ non_field_errors: ['Wrong password.'] }), 'Wrong password.'],
  ['that there is no connection', 'offline', 'No connection to our server. Check your internet connection.'],
  ['that the server has a problem', { status: 500 }, 'Our server has a problem. Please try again later.'],
])('says %s', async (_, answer, text) => {
  server(() => answer);
  await signIn(open('login'));
  await waitFor(() => expect(toast()).toBe(text));
});

it('shows at the field what is wrong with a registration', async () => {
  server(() => problem({ username: ['This name is taken.'] }));
  const user = open('register');
  await user.type(await screen.findByLabelText('Username'), 'ada');
  await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct horse battery');
  await user.type(screen.getByLabelText('Repeat password'), 'correct horse battery');
  await user.press(screen.getByRole('checkbox'));
  await user.press(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByText('This name is taken.')).toBeOnTheScreen();
});

describe('links in the verification email', () => {
  it('signs the user in', async () => {
    const requests = server(() => ({ status: 200, data: TOKENS }));
    open('auth/verified?exchange_token=abc');
    await waitFor(() => expect(isSignedIn()).toBe(true));
    expect(requests[0]).toMatchObject({ url: '/auth/exchange-token/', body: { exchange_token: 'abc' } });
  });

  it('offers a new link when the old one has expired', async () => {
    const requests = server(() => ({ status: 200 }));
    const user = open('auth/verify-error?reason=verification_failed');
    await user.press(await screen.findByRole('button', { name: 'Get a new link' }));
    await user.type(await screen.findByLabelText('Email address'), 'ada@example.com');
    await user.press(screen.getByRole('button', { name: 'Send again' }));
    await waitFor(() => expect(toast()).toBe('A new email is on its way'));
    expect(requests[0]).toMatchObject({ url: '/auth/email/resend/', body: { email: 'ada@example.com' } });
  });
});
