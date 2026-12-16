// Realtime presence, personal timers, presence checks, preset cheers/phrases and stylised snapshots over one
// WebSocket per tab. No chat, no free text, no live media, nothing media-related is stored.
import { WebSocketServer, WebSocket, type RawData } from "ws";
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { stylize } from "./snapshot.ts";
import { pushCheck } from "./push.ts";
import { prisma } from "./db.ts";
import { SESSION_COOKIE, parseCookies, userFromToken } from "./auth.ts";
import { ROOM_SLUGS } from "../lib/rooms.ts";
import { CHEERS, PHRASES } from "../lib/cheers.ts";
import { dhakaDay } from "../lib/day.ts";
import { IDLE_TIMER, advance, sanitizeTimer, type TimerState } from "../lib/timer.ts";

type Member = { id: string; nameBn: string; nameEn: string; avatar: string; color: string };
type Presence = {
  member: Member;
  sockets: Set<Sock>;
  sessionId: string | null;
  day: string;
  away: boolean;
  awaySince: number;
  /** Counted study time in this session: not away, not on a break, not paused. */
  studyMs: number;
  /** Time counted while a presence check is unanswered; kept only if they answer. */
  pendingMs: number;
  /** Seconds already recorded today in earlier sessions (for the "today" figure on tiles). */
  todayBase: number;
  flushedSec: number;
  timer: TimerState;
  /** Non-break, non-away time accumulated toward the next presence check. */
  watchMs: number;
  nextCheckMs: number;
  checkSentAt: number | null;
  checkedIn: boolean;
  snap: string | null; // base64 PNG of the already-stylised image, memory only
  snapAt: number;
  lastSnapIn: number;
  camOk: boolean;
  camCheckedAt: number;
};
type Sock = WebSocket & { alive?: boolean; userId?: string; room?: string; visible?: boolean };
type FeedItem = { k: "c" | "s"; i: number; at: number; from: { id: string; nameBn: string; nameEn: string; avatar: string } };

const MIN = 60_000;
const AUTO_CHECKIN_ACTIVE_MS = 10 * MIN; // 10 attentive minutes in a room tick today's attendance
// Presence check ("Still there?"): about once per 25 minutes of each person's own non-break time,
// at a random moment between minute 5 and 19 of that stretch, so never right after joining and
// never during their break. 10 minutes to answer, in the page or from a phone notification.
// Development-only fast mode for testing (MJ_FAST_CHECK=1): ~40 s periods, 20 s to answer.
const FAST = process.env.NODE_ENV !== "production" && process.env.MJ_FAST_CHECK === "1";
const CHECK_PERIOD = FAST ? 40_000 : 25 * MIN;
const CHECK_EARLIEST = FAST ? 8_000 : 5 * MIN;
const CHECK_LATEST = FAST ? 30_000 : 19 * MIN;
const CHECK_WINDOW = FAST ? 20_000 : 10 * MIN;
// Leaving the browser (reading a PDF, screen off, network drop) never removes anyone: the room
// keeps their place. Only an unanswered check marks them away, and 15 minutes later they leave.
const AWAY_REMOVE_MS = FAST ? 30_000 : 15 * MIN;
const FLUSH_MS = 60_000;
/** WebSocket close code the page sends when the person leaves the room on purpose. */
const CLOSE_BYE = 4000;
const CLOSE_REMOVED = 4002;
const TICK_MS = 5000;
const randomCheckPoint = () => CHECK_EARLIEST + Math.random() * (CHECK_LATEST - CHECK_EARLIEST);
const MAX_SOCKETS_PER_USER = 4;
const MAX_CONNECTIONS = 5000;
const MEMBER_LIST_CAP = 60;
const CHEER_GAP_MS = 4000;
const CHEERS_PER_HOUR = 40;
const PHRASE_GAP_MS = 15_000;
const PHRASES_PER_HOUR = 20;
const FEED_SIZE = 12;
// Snapshots: at most one per 25 s, max 30 KB in; stylised by ./snapshot.ts before anyone sees them.
const SNAP_MIN_GAP = 25_000;
const SNAP_MAX_BYTES = 30_000;
const SNAP_STALE_MS = 150_000;

export type Hub = {
  kick: (userId: string) => void;
  counts: () => { total: number; rooms: Record<string, number> };
  here: (userId: string) => boolean;
};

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

  // Sessions left open by a crash or restart are closed; their last saved minute count stays.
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
    const members: (Member & { away?: 1; cam?: 1; tm: TimerState["m"]; te?: number; tr?: number; td: number })[] = [];
    let n = 0;
    let away = 0;
    let focusing = 0;
    for (const p of m.values()) {
      if (p.away) away++;
      else n++;
      if (!p.away && p.timer.m === "f") focusing++;
      if (members.length < MEMBER_LIST_CAP)
        members.push({
          ...p.member,
          ...(p.away ? { away: 1 as const } : {}),
          ...(p.snap ? { cam: 1 as const } : {}),
          tm: p.timer.m,
          ...(p.timer.e !== null ? { te: p.timer.e } : {}),
          ...(p.timer.r !== null ? { tr: p.timer.r } : {}),
          td: todaySec(p),
        });
    }
    return { t: "room", n, away, focusing, members };
  }

  const counting = (p: Presence) => !p.away && p.timer.m !== "b" && p.timer.m !== "p";
  const todaySec = (p: Presence) => p.todayBase + Math.floor(p.studyMs / 1000);
  const isVisible = (p: Presence) => [...p.sockets].some((s) => s.visible && s.readyState === WebSocket.OPEN);

  function setAway(slug: string, p: Presence, away: boolean) {
    if (p.away === away) return;
    if (away) p.awaySince = Date.now();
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

  // Presence checks, study time, timer roll-over, attendance, day change and stale snapshots.
  setInterval(() => {
    const now = Date.now();
    const today = dhakaDay();
    for (const [slug, m] of rooms) {
      for (const p of m.values()) {
        const adv = advance(p.timer, now);
        if (adv.event) {
          p.timer = adv.state;
          dirtyRooms.add(slug);
        }
        if (p.day !== today) void rollDay(slug, p, today);
        if (p.checkSentAt !== null) {
          if (counting(p)) p.pendingMs += TICK_MS;
          if (now - p.checkSentAt > CHECK_WINDOW) {
            p.checkSentAt = null;
            p.pendingMs = 0;
            p.watchMs = 0;
            p.nextCheckMs = randomCheckPoint();
            setAway(slug, p, true);
          }
        } else if (!p.away) {
          if (counting(p)) p.studyMs += TICK_MS;
          if (p.timer.m !== "b") {
            p.watchMs += TICK_MS;
            if (p.watchMs >= p.nextCheckMs) sendCheck(slug, p, now);
          }
        } else if (now - p.awaySince > AWAY_REMOVE_MS) {
          void remove(slug, p, CLOSE_REMOVED);
          continue;
        }
        if (!p.checkedIn && p.studyMs >= AUTO_CHECKIN_ACTIVE_MS) {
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
  }, TICK_MS).unref();

  // Save running study time every minute, so a crash or redeploy loses at most a minute.
  setInterval(() => {
    for (const m of rooms.values())
      for (const p of m.values()) {
        const sec = Math.floor(p.studyMs / 1000);
        if (!p.sessionId || sec === p.flushedSec) continue;
        p.flushedSec = sec;
        prisma.studySession.update({ where: { id: p.sessionId }, data: { seconds: sec } }).catch((e) => console.error("[rt] flush", e));
      }
  }, FLUSH_MS).unref();

  function sendCheck(slug: string, p: Presence, now: number) {
    p.checkSentAt = now;
    toUser(p, { t: "check", until: now + CHECK_WINDOW });
    // Not looking at the page (another app, screen off, socket dropped): ask by notification.
    if (!isVisible(p)) void pushCheck(p.member.id, slug).catch((e) => console.error("[push]", e));
  }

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
    for (const [slug, m] of rooms) {
      const p = m.get(userId);
      if (p) void remove(slug, p);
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

  async function startSession(p: Presence, slug: string) {
    try {
      const [s, earlier] = await Promise.all([
        prisma.studySession.create({ data: { userId: p.member.id, room: slug, day: p.day }, select: { id: true } }),
        prisma.studySession.aggregate({ where: { userId: p.member.id, day: p.day, endedAt: { not: null } }, _sum: { seconds: true } }),
      ]);
      p.sessionId = s.id;
      p.todayBase = earlier._sum.seconds ?? 0;
      dirtyRooms.add(slug);
      if (rooms.get(slug)!.get(p.member.id) !== p) await endSession(p); // left before the row was written
    } catch (e) {
      console.error("[rt] session start", e);
    }
  }

  async function join(ws: Sock, slug: string, member: Member) {
    const m = rooms.get(slug)!;
    let p = m.get(member.id);
    dirtyRooms.add(slug);
    countsDirty = true;
    // Being in one room at a time: a place kept open in another room with no page attached ends.
    for (const [other, om] of rooms) {
      const q = om.get(member.id);
      if (other !== slug && q && q.sockets.size === 0) void remove(other, q);
    }
    if (p) {
      p.sockets.add(ws);
      if (p.away) send(ws, { t: "away", v: true });
      if (p.checkSentAt !== null) send(ws, { t: "check", until: p.checkSentAt + CHECK_WINDOW });
      return;
    }
    const presence: Presence = {
      member,
      sockets: new Set([ws]),
      sessionId: null,
      day: dhakaDay(),
      away: false,
      awaySince: 0,
      studyMs: 0,
      pendingMs: 0,
      todayBase: 0,
      flushedSec: 0,
      timer: IDLE_TIMER,
      watchMs: 0,
      nextCheckMs: randomCheckPoint(),
      checkSentAt: null,
      checkedIn: false,
      snap: null,
      snapAt: 0,
      lastSnapIn: 0,
      camOk: false,
      camCheckedAt: 0,
    };
    p = presence;
    m.set(member.id, presence);
    await startSession(presence, slug);
    await prisma.user.update({ where: { id: member.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }

  async function endSession(p: Presence) {
    if (!p.sessionId) return;
    const id = p.sessionId;
    p.sessionId = null;
    // Recorded duration is counted study time only (no away, break or paused time).
    const seconds = Math.floor(p.studyMs / 1000);
    await prisma.studySession.update({ where: { id }, data: { endedAt: new Date(), seconds } }).catch((e) => console.error("[rt] session end", e));
  }

  /** At Dhaka midnight the session is split, so each day's total is right. */
  const rolling = new Set<Presence>();
  async function rollDay(slug: string, p: Presence, today: string) {
    if (rolling.has(p)) return;
    rolling.add(p);
    await endSession(p);
    p.day = today;
    p.studyMs = 0;
    p.pendingMs = 0;
    p.flushedSec = 0;
    p.todayBase = 0;
    p.checkedIn = false;
    if (rooms.get(slug)!.get(p.member.id) === p) await startSession(p, slug);
    rolling.delete(p);
  }

  /** Takes someone out of a room: they left on purpose, or stayed away too long. */
  async function remove(slug: string, p: Presence, closeCode?: number) {
    const m = rooms.get(slug)!;
    if (m.get(p.member.id) !== p) return;
    m.delete(p.member.id);
    dirtyRooms.add(slug);
    countsDirty = true;
    if (p.snap) toRoom(slug, { t: "snap", id: p.member.id, img: null });
    if (closeCode) for (const s of p.sockets) s.close(closeCode, "removed");
    await endSession(p);
  }

  function leave(ws: Sock, code: number) {
    const slug = ws.room;
    const userId = ws.userId;
    if (!slug || !userId || slug === "lobby") return;
    const p = rooms.get(slug)!.get(userId);
    if (!p || !p.sockets.delete(ws)) return;
    // Only a deliberate leave ends the visit. A dropped connection keeps the place.
    if (code === CLOSE_BYE && p.sockets.size === 0) void remove(slug, p);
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

  /** Any deliberate action (answering, changing the timer) proves presence. */
  function markPresent(slug: string, p: Presence) {
    const wasAsked = p.checkSentAt !== null || p.away;
    if (p.checkSentAt !== null) {
      p.studyMs += p.pendingMs;
      p.pendingMs = 0;
      // Next check lands in the following ~25-minute stretch, at a fresh random point.
      p.watchMs = 0;
      p.nextCheckMs = Math.max(CHECK_PERIOD - p.nextCheckMs, 0) + randomCheckPoint();
      p.checkSentAt = null;
    }
    if (p.away) {
      p.watchMs = 0;
      p.nextCheckMs = randomCheckPoint();
      setAway(slug, p, false);
    }
    if (wasAsked) toUser(p, { t: "ok" });
  }

  /** Answer from a notification (/api/here). */
  function here(userId: string): boolean {
    let found = false;
    for (const [slug, m] of rooms) {
      const p = m.get(userId);
      if (p) {
        found = true;
        markPresent(slug, p);
      }
    }
    return found;
  }

  function onTimer(ws: Sock, raw: unknown, sync: boolean) {
    const p = presenceOf(ws);
    if (!p) return;
    if (limited(`t:${p.member.id}`, 300, 120)) return;
    const next = sanitizeTimer(raw, Date.now());
    if (!next) return;
    p.timer = next;
    // A re-sync after reconnecting is automatic, so it does not answer a check; a button press does.
    if (!sync) markPresent(ws.room!, p);
    dirtyRooms.add(ws.room!);
  }

  function onHere(ws: Sock) {
    const p = presenceOf(ws);
    if (!p) return;
    markPresent(ws.room!, p);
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
      const out = await stylize(data);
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
    ws.on("close", (code: number) => {
      lobby.delete(ws);
      leave(ws, code);
    });
    ws.on("error", () => {});
    ws.on("message", (data: RawData, isBinary: boolean) => {
      if (isBinary) {
        void onSnapshot(ws, Buffer.isBuffer(data) ? data : Buffer.concat(data as Buffer[]));
        return;
      }
      const text = String(data);
      if (text.length > 300) return;
      let msg: { t?: string; i?: unknown; s?: unknown; y?: unknown; v?: unknown };
      try {
        msg = JSON.parse(text);
      } catch {
        return;
      }
      if (msg.t === "cheer") onEvent(ws, "c", msg.i);
      else if (msg.t === "say") onEvent(ws, "s", msg.i);
      else if (msg.t === "here") onHere(ws);
      else if (msg.t === "timer") onTimer(ws, msg.s, msg.y === 1);
      else if (msg.t === "vis") ws.visible = msg.v === 1;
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

  const hub: Hub = { kick, counts, here };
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
