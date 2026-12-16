import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { CONSENT_VERSION, SESSION_COOKIE, SESSION_MAX_AGE, hashToken, newToken } from "@/server/auth.ts";
import { currentUser, rateLimit, sameOrigin } from "@/server/session.ts";
import { generateIdentity } from "@/lib/names.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  // IP is used only in memory for rate limiting; it is never stored.
  if (!rateLimit(`consent:${ip}`, 10, 3600_000)) return NextResponse.json({ error: "rate" }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as { agree?: boolean; adult?: boolean };
  if (body.agree !== true || body.adult !== true) return NextResponse.json({ error: "consent" }, { status: 400 });

  if (await currentUser()) return NextResponse.json({ ok: true });

  const token = newToken();
  await prisma.user.create({
    data: { tokenHash: hashToken(token), consentAt: new Date(), consentVersion: CONSENT_VERSION, ...generateIdentity() },
  });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
