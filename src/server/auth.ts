import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db.ts";

export const SESSION_COOKIE = "mj_s";
export const CONSENT_VERSION = "2026-12-16";
/** 400 days: the maximum browsers allow. */
export const SESSION_MAX_AGE = 400 * 24 * 3600;

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) {
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

export async function userFromToken(token: string | undefined | null) {
  if (!token || token.length > 100) return null;
  return prisma.user.findUnique({ where: { tokenHash: hashToken(token) } });
}
