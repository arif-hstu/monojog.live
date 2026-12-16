import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentLang, currentUser, rateLimit, sameOrigin } from "@/server/session.ts";
import { initPush, vapidPublicKey } from "@/server/push.ts";

const MAX_DEVICES = 5;

// The server makes requests to these URLs, so only real browser push services are accepted.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^push\.services\.mozilla\.com$/, /^[a-z0-9.-]+\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

function validEndpoint(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 1000) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
    return PUSH_HOSTS.some((r) => r.test(u.hostname)) ? u.toString() : null;
  } catch {
    return null;
  }
}
const b64url = (x: unknown, max: number) => (typeof x === "string" && x.length <= max && /^[A-Za-z0-9_-]+=*$/.test(x) ? x : null);

export async function GET() {
  await initPush();
  return NextResponse.json({ key: await vapidPublicKey() }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user || user.bannedAt) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!rateLimit(`push:${user.id}`, 10, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const endpoint = validEndpoint(body?.endpoint);
  const p256dh = b64url(body?.keys?.p256dh, 200);
  const auth = b64url(body?.keys?.auth, 100);
  if (!endpoint || !p256dh || !auth) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const lang = await currentLang();
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId: user.id, endpoint, p256dh, auth, lang },
    update: { userId: user.id, p256dh, auth, lang },
  });
  // Keep only the newest few devices.
  const subs = await prisma.pushSubscription.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (subs.length > MAX_DEVICES) await prisma.pushSubscription.deleteMany({ where: { id: { in: subs.slice(MAX_DEVICES).map((s) => s.id) } } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown; all?: unknown } | null;
  if (body?.all === true) await prisma.pushSubscription.deleteMany({ where: { userId: user.id } });
  else if (typeof body?.endpoint === "string") await prisma.pushSubscription.deleteMany({ where: { userId: user.id, endpoint: body.endpoint } });
  return NextResponse.json({ ok: true });
}
