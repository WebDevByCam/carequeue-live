"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage, ServerMessage } from "@carequeue/shared";

// ── Connection states ────────────────────────────────────────────────

export type WsStatus = "connecting" | "connected" | "disconnected" | "error";

// ── Hook options ─────────────────────────────────────────────────────

interface UseWebSocketOptions {
  /** Called for every parsed server message */
  onMessage?: (msg: ServerMessage) => void;
}

// ── Hook return ──────────────────────────────────────────────────────

export interface UseWebSocketReturn {
  status: WsStatus;
  /** Send a typed client→server message */
  send: (msg: ClientMessage) => void;
  /** Last error message, if any */
  lastError: string | null;
}

/**
 * Generic WebSocket hook. Manages connection lifecycle, auto-reconnect,
 * and typed send/receive against @carequeue/shared contracts.
 *
 * Reconnects up to 5 times with exponential backoff (1s, 2s, 4s, 8s, 16s).
 */
export function useWebSocket(opts?: UseWebSocketOptions): UseWebSocketReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const retriesRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const onMessageRef = useRef(opts?.onMessage);
  onMessageRef.current = opts?.onMessage;

  const [status, setStatus] = useState<WsStatus>("disconnected");
  const [lastError, setLastError] = useState<string | null>(null);

  const connect = useCallback(() => {
    const url = process.env.NEXT_PUBLIC_WS_URL;
    if (!url) {
      setLastError("NEXT_PUBLIC_WS_URL is not configured");
      setStatus("error");
      return;
    }

    setStatus("connecting");
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setStatus("connected");
      setLastError(null);
      retriesRef.current = 0;

      // Keepalive: send ping every 5 min to prevent API Gateway idle timeout
      clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ action: "ping" }));
        }
      }, 5 * 60 * 1000);
    };

    ws.onmessage = (event) => {
      try {
        const msg: ServerMessage = JSON.parse(event.data);
        onMessageRef.current?.(msg);
      } catch {
        console.error("[ws] Failed to parse message");
      }
    };

    ws.onerror = () => {
      setLastError("WebSocket connection error");
      setStatus("error");
    };

    ws.onclose = () => {
      setStatus("disconnected");
      wsRef.current = null;
      clearInterval(pingIntervalRef.current);

      // Auto-reconnect with exponential backoff (max 5 retries)
      if (retriesRef.current < 5) {
        const delay = Math.pow(2, retriesRef.current) * 1000;
        retriesRef.current += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      }
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimerRef.current);
      clearInterval(pingIntervalRef.current);
      retriesRef.current = 999; // prevent reconnect on unmount
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { status, send, lastError };
}
