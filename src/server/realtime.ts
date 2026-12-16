// Realtime presence, presence checks, preset cheers/phrases and blurred snapshots over one
// WebSocket per tab. No chat, no free text, no live media, nothing media-related is stored.
import { WebSocketServer, WebSocket, type RawData } from "ws";
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import sharp from "sharp";
import { prisma } from "./db.ts";
import { SESSION_COOKIE, parseCookies, userFromToken } from "./auth.ts";
import { ROOM_SLUGS } from "../lib/rooms.ts";
import { CHEERS, PHRASES } from "../lib/cheers.ts";
import { dhakaDay } from "../lib/day.ts";
import { phaseAt } from "../lib/timer.ts";

type Member = { id: string; nameBn: string; nameEn: string; avatar: string; color: string };
type Check = { cycle: number; at: number; sentAt: number | null; done: boolean };
type Presence = {
  member: Member;
  sockets: Set<WebSocket>;
  sessionId: string | null;
  joinedAt: number;
  away: boolean;
  awaySince: number;
  awayMs: number;
  check: Check | null;
  checkedIn: boolean;
  snap: string | null; // base64 of the already-blurred 32x24 image, memory only
  snapAt: number;
  lastSnapIn: number;
  camOk: boolean;
  camCheckedAt: number;
};
type Sock = WebSocket & { alive?: boolean; userId?: string; room?: string };
type FeedItem = { k: "c" | "s"; i: number; at: number; from: { id: string; nameBn: string; nameEn: string; avatar: string } };

const MIN = 60_000;
const AUTO_CHECKIN_ACTIVE_MS = 10 * MIN; // 10 attentive minutes in a room tick today's attendance
// Presence check: random moment between minute 5 and 19 of each 25-minute focus block,
// never in the first minute after joining; 5 minutes to answer.
const CHECK_EARLIEST = 5 * MIN;
const CHECK_LATEST = 19 * MIN;
// Development-only fast mode for testing (MJ_FAST_CHECK=1): check ~8 s after joining, 20 s to answer.
const FAST = process.env.NODE_ENV !== "production" && process.env.MJ_FAST_CHECK === "1";
const CHECK_WINDOW = FAST ? 20_000 : 5 * MIN;
const MAX_SOCKETS_PER_USER = 4;
const MAX_CONNECTIONS = 5000;
const MEMBER_LIST_CAP = 60;
const CHEER_GAP_MS = 4000;
const CHEERS_PER_HOUR = 40;
const PHRASE_GAP_MS = 15_000;
const PHRASES_PER_HOUR = 20;
const FEED_SIZE = 12;
// Snapshots: at most one per 25 s, max 30 KB in; reduced to 32x24 grayscale + blur out.
const SNAP_MIN_GAP = 25_000;
const SNAP_MAX_BYTES = 30_000;
const SNAP_STALE_MS = 150_000;
const SNAP_W = 32;
const SNAP_H = 24;

sharp.concurrency(1); // shared server: keep image work on one thread
sharp.cache(false);

export type Hub = { kick: (userId: string) => void; counts: () => { total: number; rooms: Record<string, number> } };

export function attachRealtime(server: Server, fallbackUpgrade?: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): Hub {
  const wss = new WebSocketServer({ noServer: true, maxPayload: SNAP_MAX_BYTES, perMessageDeflate: false });
  const rooms = new Map<string, Map<string, Presence>>();
  const feeds = new Map<string, FeedItem[]>();
  const lobby = new Set<Sock>();
  const rateLog = new Map<string, number[]>();
  const dirtyRooms = new Set<string>();
  let countsDirty = false;

  for (const slug of ROOM_SLUGS) {
    rooms.set(slug, new Map());
    feeds.set(slug, []);
  }

  // Sessions left open by a crash or restart are closed with no duration (excluded from averages).
  prisma.studySession
    .updateMany({ where: { endedAt: null }, data: { endedAt: new Date() } })
    .catch((e) => console.error("[rt] close stale sessions", e));

  const send = (ws: WebSocket, msg: unknown) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };
  const toUser = (p: Presence, msg: unknown) => {
    const s = JSON.stringify(msg);
    for (const ws of p.sockets) if (ws.readyState === WebSocket.OPEN) ws.send(s);
  };
  const toRoom = (slug: string, msg: unknown) => {
    const s = JSON.stringify(msg);
    for (const p of rooms.get(slug)!.values()) for (const ws of p.sockets) if (ws.readyState === WebSocket.OPEN) ws.send(s);
  };

  /** Only attentive (not away) people count as "studying now". */
  function counts() {
    const out: Record<string, number> = {};
    let total = 0;
    for (const [slug, m] of rooms) {
      let n = 0;
      for (const p of m.values()) if (!p.away) n++;
      out[slug] = n;
      total += n;
    }
    return { total, rooms: out };
  }

  function roomState(slug: string) {
    const m = rooms.get(slug)!;
    const members: (Member & { away?: 1; cam?: 1 })[] = [];
    let n = 0;
    let away = 0;
    for (const p of m.values()) {
      if (p.away) away++;
      else n++;
      if (members.length < MEMBER_LIST_CAP) members.push({ ...p.member, ...(p.away ? { away: 1 as const } : {}), ...(p.snap ? { cam: 1 as const } : {}) });
    }
    return { t: "room", n, away, members };
  }

  function activeMs(p: Presence, now: number) {
    return now - p.joinedAt - p.awayMs - (p.away ? now - p.awaySince : 0);
  }

  function setAway(slug: string, p: Presence, away: boolean) {
    if (p.away === away) return;
    const now = Date.now();
    if (away) p.awaySince = now;
    else p.awayMs += now - p.awaySince;
    p.away = away;
    toUser(p, { t: "away", v: away });
    dirtyRooms.add(slug);
    countsDirty = true;
  }

  function limited(key: string, gapMs: number, perHour: number): boolean {
    const now = Date.now();
    const log = (rateLog.get(key) ?? []).filter((t) => now - t < 3600_000);
    if ((log.length && now - log[log.length - 1] < gapMs) || log.length >= perHour) {
      rateLog.set(key, log);
      return true;
    }
    log.push(now);
    rateLog.set(key, log);
    return false;
  }

  // Coalesce presence broadcasts: at most one per room per second.
  setInterval(() => {
    for (const slug of dirtyRooms) toRoom(slug, roomState(slug));
    dirtyRooms.clear();
    if (countsDirty) {
      countsDirty = false;
      const msg = JSON.stringify({ t: "counts", ...counts() });
      for (const s of lobby) if (s.readyState === WebSocket.OPEN) s.send(msg);
      for (const m of rooms.values()) for (const p of m.values()) for (const s of p.sockets) if (s.readyState === WebSocket.OPEN) s.send(msg);
    }
  }, 1000).unref();

  // Presence checks, auto attendance and stale snapshots.
  setInterval(() => {
    const now = Date.now();
    const ph = phaseAt(now);
    const blockStart = now - (ph.totalMs - ph.remainingMs);
    for (const [slug, m] of rooms) {
      for (const p of m.values()) {
        if (FAST && !p.check) p.check = { cycle: ph.cycleIndex, at: p.joinedAt + 8000, sentAt: null, done: false };
        if (ph.kind === "focus" && (!p.check || p.check.cycle !== ph.cycleIndex)) {
          const earliest = Math.max(blockStart + CHECK_EARLIEST, p.joinedAt + MIN);
          const latest = blockStart + CHECK_LATEST;
          p.check =
            earliest <= latest
              ? { cycle: ph.cycleIndex, at: earliest + Math.random() * (latest - earliest), sentAt: null, done: false }
              : { cycle: ph.cycleIndex, at: Infinity, sentAt: null, done: true };
        }
        const c = p.check;
        if (c && !c.done) {
          if (c.sentAt === null && now >= c.at) {
            c.sentAt = now;
            toUser(p, { t: "check", until: now + CHECK_WINDOW });
          } else if (c.sentAt !== null && now - c.sentAt > CHECK_WINDOW) {
            c.done = true;
            setAway(slug, p, true);
          }
        }
        if (!p.checkedIn && activeMs(p, now) >= AUTO_CHECKIN_ACTIVE_MS) {
          p.checkedIn = true;
          void autoCheckin(p);
        }
        if (p.snap && now - p.snapAt > SNAP_STALE_MS) {
          p.snap = null;
          toRoom(slug, { t: "snap", id: p.member.id, img: null });
          dirtyRooms.add(slug);
        }
      }
    }
  }, 5000).unref();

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

  // Enforce bans made from the admin page or by auto-ban.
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

  async function autoCheckin(p: Presence) {
    const day = dhakaDay();
    try {
      await prisma.checkin.upsert({ where: { userId_day: { userId: p.member.id, day } }, create: { userId: p.member.id, day }, update: {} });
      toUser(p, { t: "checkin", day });
    } catch (e) {
      console.error("[rt] auto checkin", e);
    }
  }

  async function join(ws: Sock, slug: string, member: Member) {
    const m = rooms.get(slug)!;
    let p = m.get(member.id);
    dirtyRooms.add(slug);
    countsDirty = true;
    if (p) {
      p.sockets.add(ws);
      if (p.away) send(ws, { t: "away", v: true });
      return;
    }
    const presence: Presence = {
      member,
      sockets: new Set([ws]),
      sessionId: null,
      joinedAt: Date.now(),
      away: false,
      awaySince: 0,
      awayMs: 0,
      check: null,
      checkedIn: false,
      snap: null,
      snapAt: 0,
      lastSnapIn: 0,
      camOk: false,
      camCheckedAt: 0,
    };
    p = presence;
    m.set(member.id, presence);
    try {
      const s = await prisma.studySession.create({ data: { userId: member.id, room: slug, day: dhakaDay() }, select: { id: true } });
      presence.sessionId = s.id;
      if (m.get(member.id) !== presence) await endSession(presence); // left before the row was written
      await prisma.user.update({ where: { id: member.id }, data: { lastSeenAt: new Date() } });
    } catch (e) {
      console.error("[rt] session start", e);
    }
  }

  async function endSession(p: Presence) {
    if (!p.sessionId) return;
    const now = Date.now();
    // Recorded duration excludes time marked away.
    const seconds = Math.max(0, Math.round(activeMs(p, now) / 1000));
    const id = p.sessionId;
    p.sessionId = null;
    await prisma.studySession.update({ where: { id }, data: { endedAt: new Date(now), seconds } }).catch((e) => console.error("[rt] session end", e));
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
    dirtyRooms.add(slug);
    countsDirty = true;
    if (p.snap) toRoom(slug, { t: "snap", id: userId, img: null });
    await endSession(p);
  }

  function presenceOf(ws: Sock) {
    if (!ws.userId || !ws.room || ws.room === "lobby") return null;
    return rooms.get(ws.room)?.get(ws.userId) ?? null;
  }

  function onEvent(ws: Sock, kind: "c" | "s", i: unknown) {
    const p = presenceOf(ws);
    if (!p) return;
    const list = kind === "c" ? CHEERS : PHRASES;
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= list.length) return;
    const blocked = kind === "c" ? limited(`c:${p.member.id}`, CHEER_GAP_MS, CHEERS_PER_HOUR) : limited(`s:${p.member.id}`, PHRASE_GAP_MS, PHRASES_PER_HOUR);
    if (blocked) return send(ws, { t: "slow" });
    const item: FeedItem = { k: kind, i, at: Date.now(), from: { id: p.member.id, nameBn: p.member.nameBn, nameEn: p.member.nameEn, avatar: p.member.avatar } };
    const feed = feeds.get(ws.room!)!;
    feed.push(item);
    if (feed.length > FEED_SIZE) feed.shift();
    toRoom(ws.room!, { t: "ev", ...item });
  }

  function onHere(ws: Sock) {
    const p = presenceOf(ws);
    if (!p) return;
    if (p.check && p.check.sentAt !== null && !p.check.done) p.check.done = true;
    if (p.away) setAway(ws.room!, p, false);
    send(ws, { t: "ok" });
  }

  async function onSnapshot(ws: Sock, data: Buffer) {
    const p = presenceOf(ws);
    if (!p || p.away) return;
    const now = Date.now();
    if (now - p.lastSnapIn < SNAP_MIN_GAP || data.length > SNAP_MAX_BYTES) return;
    p.lastSnapIn = now;
    if (!p.camOk || now - p.camCheckedAt > 60_000) {
      const u = await prisma.user.findUnique({ where: { id: p.member.id }, select: { cameraConsentAt: true } }).catch(() => null);
      p.camOk = !!u?.cameraConsentAt;
      p.camCheckedAt = now;
      if (!p.camOk) return;
    }
    try {
      // The original never leaves this function and is never written anywhere.
      const out = await sharp(data, { limitInputPixels: 640 * 480, failOn: "error" })
        .rotate()
        .resize(SNAP_W, SNAP_H, { fit: "cover" })
        .grayscale()
        .toColourspace("b-w")
        .blur(0.6)
        .jpeg({ quality: 55 })
        .toBuffer();
      if (!rooms.get(ws.room!)?.has(p.member.id)) return;
      p.snap = out.toString("base64");
      p.snapAt = Date.now();
      toRoom(ws.room!, { t: "snap", id: p.member.id, img: p.snap });
      dirtyRooms.add(ws.room!);
    } catch {
      /* not an image: ignore */
    }
  }

  function onCamOff(ws: Sock) {
    const p = presenceOf(ws);
    if (!p || !p.snap) return;
    p.snap = null;
    toRoom(ws.room!, { t: "snap", id: p.member.id, img: null });
    dirtyRooms.add(ws.room!);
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
    ws.on("message", (data: RawData, isBinary: boolean) => {
      if (isBinary) {
        void onSnapshot(ws, Buffer.isBuffer(data) ? data : Buffer.concat(data as Buffer[]));
        return;
      }
      const text = String(data);
      if (text.length > 200) return;
      let msg: { t?: string; i?: unknown };
      try {
        msg = JSON.parse(text);
      } catch {
        return;
      }
      if (msg.t === "cheer") onEvent(ws, "c", msg.i);
      else if (msg.t === "say") onEvent(ws, "s", msg.i);
      else if (msg.t === "here") onHere(ws);
      else if (msg.t === "camoff") onCamOff(ws);
      else if (msg.t === "ping") send(ws, { t: "pong", now: Date.now() });
    });

    send(ws, { t: "hello", now: Date.now(), ...counts() });
    if (ctx.room === "lobby") {
      lobby.add(ws);
    } else if (ctx.member) {
      const slug = ctx.room;
      void join(ws, slug, ctx.member).then(() => {
        send(ws, roomState(slug));
        send(ws, { t: "feed", items: feeds.get(slug) });
        const snaps: { id: string; img: string }[] = [];
        for (const p of rooms.get(slug)!.values()) if (p.snap) snaps.push({ id: p.member.id, img: p.snap });
        if (snaps.length) send(ws, { t: "snaps", items: snaps });
      });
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
    for (const m of rooms.values()) for (const p of m.values()) pending.push(endSession(p));
    await Promise.all(pending);
  };
  process.once("SIGTERM", () => void shutdown().finally(() => process.exit(0)));
  process.once("SIGINT", () => void shutdown().finally(() => process.exit(0)));

  return hub;
}
