import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser, rateLimit } from "@/server/session.ts";
import { computeStreak, dhakaDay } from "@/lib/day.ts";
import { loadStats } from "@/server/userData.ts";

// The card shown when someone taps a tile: name, avatar, streak, today's goal count and the
// study record (daily totals only, never times of day). No gender, no free text, no room list.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await currentUser();
  if (!viewer || viewer.bannedAt) return NextResponse.json({ error: "auth" }, { status: 401 });
  if (!rateLimit(`card:${viewer.id}`, 60, 60_000)) return NextResponse.json({ error: "rate" }, { status: 429 });
  const { id } = await params;
  const today = dhakaDay();
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      nameBn: true,
      nameEn: true,
      avatar: true,
      color: true,
      bannedAt: true,
      createdAt: true,
      checkins: { select: { day: true }, orderBy: { day: "desc" }, take: 800 },
      goals: { where: { day: today }, select: { doneAt: true } },
    },
  });
  if (!user || user.bannedAt) return NextResponse.json({ error: "not found" }, { status: 404 });
  const s = computeStreak(user.checkins.map((c) => c.day), today);
  const stats = await loadStats(id, user.createdAt);
  return NextResponse.json(
    {
      nameBn: user.nameBn,
      nameEn: user.nameEn,
      avatar: user.avatar,
      color: user.color,
      streak: s.current,
      goalsTotal: user.goals.length,
      goalsDone: user.goals.filter((g) => g.doneAt).length,
      stats,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
