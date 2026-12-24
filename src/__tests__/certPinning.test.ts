import { initializeSslPinning } from 'react-native-ssl-public-key-pinning';
import { parsePins, startPinning } from '@/lib/certPinning';
import * as certPinning from '@/lib/certPinning';
import { http, publicHttp } from '@/services/http';
import { refreshTokens } from '@/services/session';
import { tokenStorage } from '@/lib/storage';
import { mockServer } from '@/test-utils/server';

jest.mock('react-native-ssl-public-key-pinning', () => ({
  initializeSslPinning: jest.fn(async () => undefined),
}));

const initialize = jest.mocked(initializeSslPinning);
beforeEach(() => initialize.mockClear());
afterEach(() => jest.restoreAllMocks());

it('is off without pins', async () => {
  await startPinning(undefined, 'https://api.test/api/v1');
  await startPinning('[]', 'https://api.test/api/v1');
  expect(initialize).not.toHaveBeenCalled();
});

it('pins the address of the backend', async () => {
  await startPinning('["a=","b="]', 'https://api.test:8443/api/v1');
  expect(initialize).toHaveBeenCalledWith({ 'api.test': { publicKeyHashes: ['a=', 'b='] } });
});

it.each(['not json', '"a="', '[1]'])('refuses %s', (value) => {
  expect(() => parsePins(value)).toThrow();
});

it('sends nothing when pinning fails', async () => {
  jest.spyOn(certPinning, 'certPinningReady').mockRejectedValue(new Error('no pinning'));
  const requests = mockServer(() => ({ status: 200 }));
  tokenStorage.setTokens('a', 'r');
  await expect(http.get('/x/')).rejects.toThrow('no pinning');
  await expect(publicHttp.post('/x/')).rejects.toThrow('no pinning');
  await expect(refreshTokens()).rejects.toThrow('no pinning');
  expect(requests).toHaveLength(0);
  // The session is kept, it may work the next time
  expect(tokenStorage.getRefresh()).toBe('r');
});
