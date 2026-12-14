import { useCallback, useEffect, useRef, useState } from 'react';

export interface LCRealtimeEvent {
  type: string;
  [key: string]: unknown;
}

export function useLearningCommunicationSocket(
  enabled: boolean,
  onEvent?: (event: LCRealtimeEvent) => void
) {
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      return;
    }

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/learning-communication`;

      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) {
            ws.close();
            return;
          }
          attempt = 0;
          setConnected(true);
        };

        ws.onmessage = (evt) => {
          try {
            const payload = JSON.parse(String(evt.data)) as LCRealtimeEvent;
            if (payload.type === 'lc:connected' || payload.type === 'presence:snapshot') {
              if (Array.isArray(payload.onlineUserIds)) {
                setOnlineUserIds(payload.onlineUserIds.map(String));
              }
            } else if (payload.type === 'presence:changed' && typeof payload.userId === 'string') {
              setOnlineUserIds((prev) => {
                const next = new Set(prev);
                if (payload.isOnline) next.add(String(payload.userId));
                else next.delete(String(payload.userId));
                return Array.from(next);
              });
            }
            onEventRef.current?.(payload);
          } catch {
            // Ignore malformed socket frames
          }
        };

        ws.onclose = () => {
          setConnected(false);
          if (!cancelled) {
            const delay = Math.min(15000, 1000 * Math.pow(2, attempt));
            attempt += 1;
            reconnectTimer = setTimeout(connect, delay);
          }
        };

        ws.onerror = () => {
          setConnected(false);
        };
      } catch {
        setConnected(false);
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled]);

  const sendSocketPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  return {
    connected,
    onlineUserIds,
    subscribeConversation: (conversationId: string) =>
      sendSocketPayload({ type: 'subscribe:conversation', conversationId }),
    subscribeCourse: (courseId: string) =>
      sendSocketPayload({ type: 'subscribe:course', courseId }),
    sendTyping: (conversationId: string, isTyping: boolean) =>
      sendSocketPayload({ type: isTyping ? 'typing:start' : 'typing:stop', conversationId }),
  };
}
