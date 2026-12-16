import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { SESSION_COOKIE } from "@/server/auth.ts";
import { currentUser, sameOrigin } from "@/server/session.ts";

// Right to erasure: deletes the user and (by cascade) all goals, attendance, sessions and reports.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (user) {
    (globalThis as unknown as { __monojogHub?: { kick: (id: string) => void } }).__monojogHub?.kick(user.id);
    await prisma.user.delete({ where: { id: user.id } });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
