import { NextResponse } from "next/server";
import { currentUser, rateLimit, sameOrigin } from "@/server/session.ts";

type Hub = { here: (userId: string) => boolean };

// "I'm here" from the phone notification (sent by the service worker, same origin, with the cookie).
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user || user.bannedAt) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!rateLimit(`here:${user.id}`, 30, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const hub = (globalThis as unknown as { __monojogHub?: Hub }).__monojogHub;
  return NextResponse.json({ ok: true, inRoom: hub?.here(user.id) ?? false });
}
