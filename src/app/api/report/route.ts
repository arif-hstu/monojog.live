import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser, rateLimit, sameOrigin } from "@/server/session.ts";
import { REPORT_REASON_KEYS } from "@/lib/cheers.ts";
import { ROOM_SLUGS } from "@/lib/rooms.ts";

/** Distinct reporters within 24h that trigger an automatic ban (an admin can lift it). */
const AUTO_BAN_REPORTERS = 3;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user || user.bannedAt) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!rateLimit(`report:${user.id}`, 10, 3600_000)) return NextResponse.json({ error: "rate" }, { status: 429 });

  const body = (await req.json().catch(() => ({}))) as { userId?: unknown; reason?: unknown; room?: unknown };
  if (typeof body.userId !== "string" || body.userId === user.id) return NextResponse.json({ error: "user" }, { status: 400 });
  if (typeof body.reason !== "string" || !REPORT_REASON_KEYS.has(body.reason)) return NextResponse.json({ error: "reason" }, { status: 400 });
  const room = typeof body.room === "string" && ROOM_SLUGS.has(body.room) ? body.room : "unknown";

  const target = await prisma.user.findUnique({ where: { id: body.userId }, select: { id: true, bannedAt: true } });
  if (!target) return NextResponse.json({ ok: true });

  const since = new Date(Date.now() - 24 * 3600_000);
  const already = await prisma.report.findFirst({ where: { reporterId: user.id, reportedId: target.id, createdAt: { gte: since } } });
  if (!already) await prisma.report.create({ data: { reporterId: user.id, reportedId: target.id, room, reason: body.reason } });

  if (!target.bannedAt) {
    const reporters = await prisma.report.groupBy({
      by: ["reporterId"],
      where: { reportedId: target.id, createdAt: { gte: since }, resolvedAt: null },
    });
    if (reporters.length >= AUTO_BAN_REPORTERS) {
      await prisma.user.update({ where: { id: target.id }, data: { bannedAt: new Date(), banReason: "auto: multiple reports" } });
      (globalThis as unknown as { __monojogHub?: { kick: (id: string) => void } }).__monojogHub?.kick(target.id);
    }
  }
  return NextResponse.json({ ok: true });
}
