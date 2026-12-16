import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser, sameOrigin } from "@/server/session.ts";
import { computeStreak, dhakaDay } from "@/lib/day.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (user.bannedAt) return NextResponse.json({ error: "banned" }, { status: 403 });
  const day = dhakaDay();
  await prisma.checkin.upsert({ where: { userId_day: { userId: user.id, day } }, create: { userId: user.id, day }, update: {} });
  const days = await prisma.checkin.findMany({ where: { userId: user.id }, select: { day: true } });
  return NextResponse.json(computeStreak(days.map((d) => d.day), day));
}
