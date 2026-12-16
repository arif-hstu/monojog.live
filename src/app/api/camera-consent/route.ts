import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser, sameOrigin } from "@/server/session.ts";

// Separate, explicit, withdrawable consent for blurred snapshot mode.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user || user.bannedAt) return NextResponse.json({ error: "auth" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { agree?: boolean };
  await prisma.user.update({ where: { id: user.id }, data: { cameraConsentAt: body.agree === true ? new Date() : null } });
  return NextResponse.json({ ok: true, camera: body.agree === true });
}
