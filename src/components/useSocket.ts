"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type Member = { id: string; nameBn: string; nameEn: string; avatar: string; color: string; away?: 1; cam?: 1; tm?: "i" | "f" | "b" | "p"; te?: number; tr?: number; td?: number };
export type FeedItem = { k: "c" | "s"; i: number; at: number; from: { id: string; nameBn: string; nameEn: string; avatar: string } };
export type ServerMsg =
  | { t: "hello"; now: number; total: number; rooms: Record<string, number> }
  | { t: "counts"; total: number; rooms: Record<string, number> }
  | { t: "room"; n: number; away: number; focusing: number; members: Member[] }
  | ({ t: "ev" } & FeedItem)
  | { t: "feed"; items: FeedItem[] }
  | { t: "check"; until: number }
  | { t: "away"; v: boolean }
  | { t: "ok" }
  | { t: "snap"; id: string; img: string | null }
  | { t: "snaps"; items: { id: string; img: string }[] }
  | { t: "checkin"; day: string }
  | { t: "slow" }
  | { t: "pong"; now: number };

export type SocketState = "connecting" | "open" | "offline" | "banned" | "removed";

/**
 * One small WebSocket per page. Reconnects with backoff and when the tab becomes visible again.
 * In the lobby (closeWhenHidden) it disconnects after 2 hidden minutes to save data. In a room a
 * dropped connection (PDF app, screen off) does not remove you; only leaving the page does.
 */
export function useSocket(room: string, onMessage: (m: ServerMsg) => void, closeWhenHidden = false) {
  const [state, setState] = useState<SocketState>("connecting");
  const [offset, setOffset] = useState(0); // serverNow - clientNow
  const wsRef = useRef<WebSocket | null>(null);
  const handler = useRef(onMessage);
  handler.current = onMessage;

  useEffect(() => {
    let stopped = false;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let hiddenTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      if (stopped || wsRef.current) return;
      setState("connecting");
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(`${proto}://${location.host}/ws?room=${encodeURIComponent(room)}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setState("open");
      };
      ws.onmessage = (e) => {
        if (wsRef.current !== ws) return; // a stale socket from an earlier mount
        let m: ServerMsg;
        try {
          m = JSON.parse(e.data);
        } catch {
          return;
        }
        if (m.t === "hello" || m.t === "pong") setOffset(m.now - Date.now());
        handler.current(m);
      };
      ws.onclose = (e) => {
        // Only clear the ref if it still points at this socket; an old socket closing late
        // (e.g. after React re-mounts the component) must not orphan the live one.
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        if (e.code === 4003 || e.code === 4002) {
          setState(e.code === 4003 ? "banned" : "removed");
          stopped = true;
          return;
        }
        if (stopped) return;
        setState("offline");
        if (closeWhenHidden && document.hidden) return; // reconnects when the tab is visible again
        retry = Math.min(retry + 1, 6);
        timer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retry) + Math.random() * 1000);
      };
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (closeWhenHidden) hiddenTimer = setTimeout(() => wsRef.current?.close(1000, "hidden"), 2 * 60_000);
      } else {
        clearTimeout(hiddenTimer);
        if (!wsRef.current) {
          clearTimeout(timer);
          retry = 0;
          connect();
        }
      }
    };
    const onOnline = () => {
      if (!wsRef.current) {
        clearTimeout(timer);
        retry = 0;
        connect();
      }
    };

    connect();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearTimeout(hiddenTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      // 4000 = leaving on purpose. Any other close (app in background, network) keeps the place.
      wsRef.current?.close(4000, "bye");
      wsRef.current = null;
    };
  }, [room, closeWhenHidden]);

  const send = useCallback((msg: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);
  const sendBinary = useCallback((data: Blob | ArrayBuffer) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(data);
  }, []);

  return { state, offset, send, sendBinary };
}
