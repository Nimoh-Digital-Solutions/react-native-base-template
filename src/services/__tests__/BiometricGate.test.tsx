import React from 'react';
import { AppState, Text, type AppStateStatus } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, userEvent } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { queryClient } from '@/lib/queryClient';
import { tokenStorage } from '@/lib/storage';
import { BiometricGate } from '@/services/BiometricGate';
import { mockServer } from '@/test-utils/server';

const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);
let changeAppState: (state: AppStateStatus) => void;

async function start() {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => {
    changeAppState = fn as typeof changeAppState;
    return { remove: jest.fn() } as never;
  });
  render(
    <QueryClientProvider client={queryClient}>
      <BiometricGate>
        <Text>secret</Text>
      </BiometricGate>
    </QueryClientProvider>,
  );
  const shownFirst = screen.queryByText('secret') !== null;
  await act(async () => {});
  return shownFirst;
}

const answer = (success: boolean) => authenticate.mockResolvedValue({ success } as never);
const goAway = (minutes: number) =>
  act(async () => {
    changeAppState('background');
    jest.advanceTimersByTime(minutes * 60_000);
    changeAppState('active');
  });

beforeEach(() => {
  jest.useFakeTimers();
  authenticate.mockReset();
  tokenStorage.setTokens('a', 'r');
  tokenStorage.setBiometricEnabled(true);
});

it('shows nothing at the start before the user is recognised', async () => {
  answer(true);
  expect(await start()).toBe(false);
  expect(screen.getByText('secret')).toBeOnTheScreen();
});

it('stays locked when the check fails, until it succeeds', async () => {
  answer(false);
  await start();
  expect(screen.queryByText('secret')).toBeNull();
  answer(true);
  await userEvent.setup().press(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('secret')).toBeOnTheScreen();
});

it('locks again after five minutes, not after one', async () => {
  answer(true);
  await start();
  answer(false);
  await goAway(1);
  expect(screen.getByText('secret')).toBeOnTheScreen();
  await goAway(5);
  expect(screen.queryByText('secret')).toBeNull();
  expect(authenticate).toHaveBeenCalledTimes(2);
});

it('lets the user sign out instead', async () => {
  answer(false);
  mockServer(() => 'offline');
  await start();
  await userEvent.setup().press(screen.getByRole('button', { name: 'Sign out' }));
  expect(screen.getByText('secret')).toBeOnTheScreen();
  expect(tokenStorage.getRefresh()).toBeUndefined();
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
});

it.each([
  ['turned off', () => tokenStorage.setBiometricEnabled(false)],
  ['signed out', () => tokenStorage.clearAll()],
])('does not ask when %s', async (_, prepare) => {
  prepare();
  expect(await start()).toBe(true);
  expect(authenticate).not.toHaveBeenCalled();
});
