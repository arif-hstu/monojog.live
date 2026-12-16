// Helpers for Next.js route handlers and server components.
import { cookies } from "next/headers";
import { SESSION_COOKIE, userFromToken } from "./auth.ts";
import type { Lang } from "../lib/format.ts";

export async function currentUser() {
  const jar = await cookies();
  return userFromToken(jar.get(SESSION_COOKIE)?.value);
}

export async function currentLang(): Promise<Lang> {
  const jar = await cookies();
  return jar.get("mj_lang")?.value === "en" ? "en" : "bn";
}

/** Reject cross-site POSTs (cookie auth + same-origin only). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Tiny in-memory rate limiter (single process is fine for this scale).
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return true;
  }
  b.n++;
  return b.n <= max;
}
