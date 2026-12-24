import { useEffect, useRef } from 'react';
import { wsManager, type WSEvent } from '@/services/websocket';

/** Call `onEvent` for each live update. `WebSocketGate` keeps the connection. */
export function useUserEvents(onEvent: (event: WSEvent) => void) {
  const latest = useRef(onEvent);
  useEffect(() => {
    latest.current = onEvent;
  });
  useEffect(() => wsManager.subscribe((event) => latest.current(event)), []);
}
