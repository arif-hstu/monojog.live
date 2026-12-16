import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "mj_admin";

// Cookie = HMAC(ADMIN_TOKEN, "admin"), so the raw token never sits in the browser
// and rotating ADMIN_TOKEN logs every admin out.
export function adminCookieValue(): string {
  return createHmac("sha256", process.env.ADMIN_TOKEN ?? "").update("monojog-admin").digest("hex");
}

export async function isAdmin(): Promise<boolean> {
  if (!process.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN.length < 16) return false;
  const v = (await cookies()).get(ADMIN_COOKIE)?.value ?? "";
  const want = adminCookieValue();
  return v.length === want.length && timingSafeEqual(Buffer.from(v), Buffer.from(want));
}
