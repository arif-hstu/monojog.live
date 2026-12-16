import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { rateLimit, sameOrigin } from "@/server/session.ts";
import { ADMIN_COOKIE, adminCookieValue } from "@/server/admin.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (!rateLimit(`admin:${ip}`, 5, 15 * 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const form = await req.formData();
  const given = Buffer.from(String(form.get("token") ?? ""));
  const want = Buffer.from(process.env.ADMIN_TOKEN ?? "");
  const ok = want.length >= 16 && given.length === want.length && timingSafeEqual(given, want);
  const res = new NextResponse(null, { status: 303, headers: { location: "/admin" } });
  if (ok) {
    res.cookies.set(ADMIN_COOKIE, adminCookieValue(), {
      httpOnly: true, sameSite: "strict", secure: process.env.COOKIE_SECURE === "true", path: "/", maxAge: 12 * 3600,
    });
  }
  return res;
}
