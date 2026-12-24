import { AppState, type AppStateStatus } from 'react-native';
import { WS_ORIGIN } from '@/lib/apiUrl';
import { tokenStorage } from '@/lib/storage';
import { addBreadcrumb } from '@/lib/sentry';
import { refreshTokens } from './session';

/** What the backend's `send_user_event()` sends, for example `{ type: 'order.updated', data: {...} }`. */
export type WSEvent = { type: string; data?: unknown; [key: string]: unknown };

type Listener = (event: WSEvent) => void;

const URL = `${WS_ORIGIN}/ws/user/events/`;

const MIN_RECONNECT_MS = 1_000;
const MAX_RECONNECT_MS = 30_000;
/** So that proxies don't close a quiet connection. */
const PING_INTERVAL_MS = 30_000;

/** Close codes of the backend. */
const NOT_AUTHENTICATED = 4401;
const FORBIDDEN = 4403;

/**
 * One connection for live updates of the signed-in user. The token goes in the first
 * message, because servers and proxies write addresses to their logs.
 */
class WebSocketManager {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectDelay = MIN_RECONNECT_MS;
  private wanted = false;
  private signedIn = false;
  private appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;

  connect() {
    this.wanted = true;
    this.appStateSubscription ??= AppState.addEventListener('change', this.handleAppState);
    if (!this.ws) this.open();
  }

  disconnect() {
    this.wanted = false;
    this.appStateSubscription?.remove();
    this.appStateSubscription = null;
    this.close();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  get isConnected(): boolean {
    return this.signedIn;
  }

  private open() {
    this.clearTimers();
    const ws = new WebSocket(URL);
    this.ws = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'auth', token: tokenStorage.getAccess() ?? '' }));
    };
    ws.onmessage = (e) => this.handleMessage(e.data);
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.signedIn = false;
      this.clearTimers();
      addBreadcrumb('websocket', 'Closed', { code: e.code });
      if (this.wanted) this.handleClose(e.code);
    };
  }

  private handleMessage(raw: unknown) {
    let event: WSEvent;
    try {
      event = JSON.parse(String(raw)) as WSEvent;
    } catch {
      return;
    }
    if (event?.type === 'auth.ok') {
      this.signedIn = true;
      this.reconnectDelay = MIN_RECONNECT_MS;
      this.pingTimer = setInterval(() => this.ws?.send('{"type":"ping"}'), PING_INTERVAL_MS);
      addBreadcrumb('websocket', 'Connected');
    } else if (event?.type && event.type !== 'pong') {
      this.listeners.forEach((fn) => fn(event));
    }
  }

  private handleClose(code: number | undefined) {
    // The backend does not accept this app. Trying again changes nothing.
    if (code === FORBIDDEN) return;
    if (code !== NOT_AUTHENTICATED) {
      this.scheduleReconnect();
      return;
    }
    // When this ends the session, WebSocketGate disconnects
    refreshTokens().then(
      () => this.scheduleReconnect(),
      () => this.scheduleReconnect(),
    );
  }

  private scheduleReconnect() {
    if (!this.wanted || this.ws || this.reconnectTimer) return;
    // Not all apps at the same moment after a restart of the server
    const delay = this.reconnectDelay * (0.75 + Math.random() / 2);
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, MAX_RECONNECT_MS);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      // A phone stops timers and connections in the background; handleAppState reconnects
      if (this.wanted && !this.ws && AppState.currentState !== 'background') this.open();
    }, delay);
  }

  private close() {
    this.clearTimers();
    this.signedIn = false;
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private clearTimers() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.reconnectTimer = null;
    this.pingTimer = null;
  }

  private handleAppState = (state: AppStateStatus) => {
    if (state === 'active' && this.wanted && !this.ws) {
      this.reconnectDelay = MIN_RECONNECT_MS;
      this.open();
    }
  };
}

export const wsManager = new WebSocketManager();
