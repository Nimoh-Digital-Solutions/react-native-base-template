import { wsManager } from '@/services/websocket';
import * as session from '@/services/session';
import { tokenStorage } from '@/lib/storage';

class FakeSocket {
  static all: FakeSocket[] = [];
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  close = jest.fn();
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  receive(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

const last = () => FakeSocket.all[FakeSocket.all.length - 1]!;
const refresh = jest.spyOn(session, 'refreshTokens');

beforeEach(() => {
  jest.useFakeTimers();
  FakeSocket.all = [];
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  refresh.mockReset();
  tokenStorage.setTokens('first', 'r');
  wsManager.connect();
  last().onopen?.();
});

afterEach(() => {
  wsManager.disconnect();
  jest.useRealTimers();
});

it('signs in with the first message, not in the address', () => {
  expect(last().url).toBe('ws://localhost:8000/ws/user/events/');
  expect(last().sent).toEqual([{ type: 'auth', token: 'first' }]);
  expect(wsManager.isConnected).toBe(false);
  last().receive({ type: 'auth.ok' });
  expect(wsManager.isConnected).toBe(true);
});

it('passes on events, but not its own messages, and pings', () => {
  const listener = jest.fn();
  const stop = wsManager.subscribe(listener);
  last().receive({ type: 'auth.ok' });
  last().receive({ type: 'pong' });
  last().receive({ type: 'order.updated', data: { id: 1 } });
  expect(listener.mock.calls).toEqual([[{ type: 'order.updated', data: { id: 1 } }]]);
  jest.advanceTimersByTime(30_000);
  expect(last().sent).toContainEqual({ type: 'ping' });
  stop();
});

it('gets a new token when the old one is refused', async () => {
  refresh.mockImplementation(async () => {
    tokenStorage.setTokens('second', 'r2');
    return 'second';
  });
  last().onclose?.({ code: 4401 });
  await jest.advanceTimersByTimeAsync(2_000);
  expect(FakeSocket.all).toHaveLength(2);
  last().onopen?.();
  expect(last().sent).toEqual([{ type: 'auth', token: 'second' }]);
});

it('stops when the backend does not accept the app', () => {
  last().onclose?.({ code: 4403 });
  jest.advanceTimersByTime(120_000);
  expect(FakeSocket.all).toHaveLength(1);
});

it('waits longer each time the server is away', () => {
  const attemptsIn = (seconds: number) => {
    const before = FakeSocket.all.length;
    for (let i = 0; i < seconds; i++) {
      last().onclose?.({ code: 1006 });
      jest.advanceTimersByTime(1_000);
    }
    return FakeSocket.all.length - before;
  };
  expect(attemptsIn(60)).toBeGreaterThan(3);
  expect(attemptsIn(60)).toBeLessThan(4);
});

it('does not reconnect after signing out', () => {
  const socket = last();
  wsManager.disconnect();
  expect(socket.close).toHaveBeenCalled();
  jest.advanceTimersByTime(120_000);
  expect(FakeSocket.all).toHaveLength(1);
});
