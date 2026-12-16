// Realtime presence + preset cheers over a single WebSocket per tab.
// Deliberately tiny messages (mobile data). No chat, no free text, no media.
import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { prisma } from "./db.ts";
import { SESSION_COOKIE, parseCookies, userFromToken } from "./auth.ts";
import { ROOM_SLUGS } from "../lib/rooms.ts";
import { CHEERS } from "../lib/cheers.ts";
import { dhakaDay } from "../lib/day.ts";

type Member = { id: string; nameBn: string; nameEn: string; avatar: string; color: string };
type Presence = {
  member: Member;
  sockets: Set<WebSocket>;
  sessionId: string | null;
  joinedAt: number;
  checkinTimer: NodeJS.Timeout | null;
};
type Sock = WebSocket & { alive?: boolean; userId?: string; room?: string };

const AUTO_CHECKIN_MS = 10 * 60_000; // 10 minutes in a room ticks today's attendance
const MAX_SOCKETS_PER_USER = 4;
const MAX_CONNECTIONS = 5000;
const MEMBER_LIST_CAP = 60;
const CHEER_GAP_MS = 4000;
const CHEERS_PER_HOUR = 40;

export type Hub = { kick: (userId: string) => void; counts: () => { total: number; rooms: Record<string, number> } };

export function attachRealtime(server: Server, fallbackUpgrade?: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): Hub {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256, perMessageDeflate: false });
  const rooms = new Map<string, Map<string, Presence>>();
  const lobby = new Set<Sock>();
  const cheerLog = new Map<string, number[]>();
  const dirtyRooms = new Set<string>();
  let countsDirty = false;

  for (const slug of ROOM_SLUGS) rooms.set(slug, new Map());

  // Sessions left open by a crash or restart are closed with no duration (excluded from averages).
  prisma.studySession
    .updateMany({ where: { endedAt: null }, data: { endedAt: new Date() } })
    .catch((e) => console.error("[rt] close stale sessions", e));

  const send = (ws: WebSocket, msg: unknown) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };

  function counts() {
    const out: Record<string, number> = {};
    let total = 0;
    for (const [slug, m] of rooms) {
      out[slug] = m.size;
      total += m.size;
    }
    return { total, rooms: out };
  }

  function roomState(slug: string) {
    const m = rooms.get(slug)!;
    const members: Member[] = [];
    for (const p of m.values()) {
      members.push(p.member);
      if (members.length >= MEMBER_LIST_CAP) break;
    }
    return { t: "room", n: m.size, members };
  }

  // Coalesce presence broadcasts: at most one per room per second.
  setInterval(() => {
    for (const slug of dirtyRooms) {
      const state = JSON.stringify(roomState(slug));
      for (const p of rooms.get(slug)!.values()) for (const s of p.sockets) if (s.readyState === WebSocket.OPEN) s.send(state);
    }
    dirtyRooms.clear();
    if (countsDirty) {
      countsDirty = false;
      const msg = JSON.stringify({ t: "counts", ...counts() });
      for (const s of lobby) if (s.readyState === WebSocket.OPEN) s.send(msg);
      for (const m of rooms.values()) for (const p of m.values()) for (const s of p.sockets) if (s.readyState === WebSocket.OPEN) s.send(msg);
    }
  }, 1000).unref();

  // Heartbeat: drop dead mobile connections so the live counter stays honest.
  setInterval(() => {
    for (const ws of wss.clients as Set<Sock>) {
      if (ws.alive === false) {
        ws.terminate();
        continue;
      }
      ws.alive = false;
      ws.ping();
    }
  }, 30_000).unref();

  // Enforce bans made from the admin page or by auto-ban, even across module instances.
  setInterval(async () => {
    const ids: string[] = [];
    for (const m of rooms.values()) for (const id of m.keys()) ids.push(id);
    if (!ids.length) return;
    try {
      const banned = await prisma.user.findMany({ where: { id: { in: ids }, bannedAt: { not: null } }, select: { id: true } });
      for (const b of banned) kick(b.id);
    } catch (e) {
      console.error("[rt] ban sweep", e);
    }
  }, 30_000).unref();

  function kick(userId: string) {
    for (const m of rooms.values()) {
      const p = m.get(userId);
      if (p) for (const s of p.sockets) s.close(4003, "banned");
    }
  }

  async function join(ws: Sock, slug: string, member: Member) {
    const m = rooms.get(slug)!;
    let p = m.get(member.id);
    dirtyRooms.add(slug);
    countsDirty = true;
    if (p) {
      p.sockets.add(ws);
    } else {
      p = { member, sockets: new Set([ws]), sessionId: null, joinedAt: Date.now(), checkinTimer: null };
      m.set(member.id, p);
      const presence = p;
      presence.checkinTimer = setTimeout(() => autoCheckin(member.id, presence), AUTO_CHECKIN_MS);
      try {
        const s = await prisma.studySession.create({ data: { userId: member.id, room: slug, day: dhakaDay() }, select: { id: true } });
        presence.sessionId = s.id;
        if (m.get(member.id) !== presence) {
          // Left before the session row was written.
          const seconds = Math.round((Date.now() - presence.joinedAt) / 1000);
          await prisma.studySession.update({ where: { id: s.id }, data: { endedAt: new Date(), seconds } });
        }
        await prisma.user.update({ where: { id: member.id }, data: { lastSeenAt: new Date() } });
      } catch (e) {
        console.error("[rt] session start", e);
      }
    }
  }

  async function autoCheckin(userId: string, p: Presence) {
    const day = dhakaDay();
    try {
      await prisma.checkin.upsert({ where: { userId_day: { userId, day } }, create: { userId, day }, update: {} });
      for (const s of p.sockets) send(s, { t: "checkin", day });
    } catch (e) {
      console.error("[rt] auto checkin", e);
    }
  }

  async function leave(ws: Sock) {
    const slug = ws.room;
    const userId = ws.userId;
    if (!slug || !userId || slug === "lobby") return;
    const m = rooms.get(slug)!;
    const p = m.get(userId);
    if (!p) return;
    p.sockets.delete(ws);
    if (p.sockets.size > 0) return;
    m.delete(userId);
    if (p.checkinTimer) clearTimeout(p.checkinTimer);
    dirtyRooms.add(slug);
    countsDirty = true;
    if (p.sessionId) {
      const seconds = Math.round((Date.now() - p.joinedAt) / 1000);
      await prisma.studySession
        .update({ where: { id: p.sessionId }, data: { endedAt: new Date(), seconds } })
        .catch((e) => console.error("[rt] session end", e));
    }
  }

  function onCheer(ws: Sock, i: unknown) {
    if (!ws.userId || !ws.room || ws.room === "lobby") return;
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= CHEERS.length) return;
    const now = Date.now();
    const log = (cheerLog.get(ws.userId) ?? []).filter((t) => now - t < 3600_000);
    if ((log.length && now - log[log.length - 1] < CHEER_GAP_MS) || log.length >= CHEERS_PER_HOUR) {
      send(ws, { t: "slow" });
      return;
    }
    log.push(now);
    cheerLog.set(ws.userId, log);
    const p = rooms.get(ws.room)?.get(ws.userId);
    if (!p) return;
    const msg = JSON.stringify({ t: "cheer", i, from: { id: p.member.id, nameBn: p.member.nameBn, nameEn: p.member.nameEn, avatar: p.member.avatar } });
    for (const other of rooms.get(ws.room)!.values()) for (const s of other.sockets) if (s.readyState === WebSocket.OPEN) s.send(msg);
  }

  wss.on("connection", (ws: Sock, _req: IncomingMessage, ctx: { room: string; member: Member | null }) => {
    ws.alive = true;
    ws.room = ctx.room;
    ws.userId = ctx.member?.id;
    ws.on("pong", () => (ws.alive = true));
    ws.on("close", () => {
      lobby.delete(ws);
      void leave(ws);
    });
    ws.on("error", () => {});
    ws.on("message", (data) => {
      let msg: { t?: string; i?: unknown };
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }
      if (msg.t === "cheer") onCheer(ws, msg.i);
      else if (msg.t === "ping") send(ws, { t: "pong", now: Date.now() });
    });

    send(ws, { t: "hello", now: Date.now(), ...counts() });
    if (ctx.room === "lobby") {
      lobby.add(ws);
    } else if (ctx.member) {
      void join(ws, ctx.room, ctx.member).then(() => send(ws, roomState(ctx.room)));
    }
  });

  server.on("upgrade", async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname !== "/ws") {
      if (fallbackUpgrade) fallbackUpgrade(req, socket, head);
      return;
    }
    const reject = (code: number) => {
      socket.write(`HTTP/1.1 ${code} No\r\nConnection: close\r\n\r\n`);
      socket.destroy();
    };

    // Cookie-authenticated socket: only accept same-origin pages.
    const origin = req.headers.origin;
    const host = (req.headers["x-forwarded-host"] as string | undefined) ?? req.headers.host;
    try {
      if (!origin || new URL(origin).host !== host) return reject(403);
    } catch {
      return reject(403);
    }
    if (wss.clients.size >= MAX_CONNECTIONS) return reject(503);

    const room = url.searchParams.get("room") ?? "lobby";
    if (room !== "lobby" && !ROOM_SLUGS.has(room)) return reject(404);

    let member: Member | null = null;
    if (room !== "lobby") {
      const user = await userFromToken(parseCookies(req.headers.cookie)[SESSION_COOKIE]).catch(() => null);
      if (!user) return reject(401);
      if (user.bannedAt) return reject(403);
      const existing = rooms.get(room)!.get(user.id);
      let total = 0;
      for (const m of rooms.values()) total += m.get(user.id)?.sockets.size ?? 0;
      if (total >= MAX_SOCKETS_PER_USER && !existing) return reject(429);
      member = { id: user.id, nameBn: user.nameBn, nameEn: user.nameEn, avatar: user.avatar, color: user.color };
    }

    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req, { room, member }));
  });

  const hub: Hub = { kick, counts };
  (globalThis as unknown as { __monojogHub?: Hub }).__monojogHub = hub;

  // Close open sessions cleanly on shutdown so durations are recorded.
  const shutdown = async () => {
    const pending: Promise<unknown>[] = [];
    for (const m of rooms.values())
      for (const p of m.values())
        if (p.sessionId)
          pending.push(
            prisma.studySession
              .update({ where: { id: p.sessionId }, data: { endedAt: new Date(), seconds: Math.round((Date.now() - p.joinedAt) / 1000) } })
              .catch(() => {}),
          );
    await Promise.all(pending);
  };
  process.once("SIGTERM", () => void shutdown().finally(() => process.exit(0)));
  process.once("SIGINT", () => void shutdown().finally(() => process.exit(0)));

  return hub;
}
