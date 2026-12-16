import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser, rateLimit, sameOrigin } from "@/server/session.ts";
import { dhakaDay } from "@/lib/day.ts";

const MAX_GOALS_PER_DAY = 6;

async function guard(req: Request) {
  if (!sameOrigin(req)) return { error: NextResponse.json({ error: "origin" }, { status: 403 }) };
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "auth" }, { status: 401 }) };
  if (user.bannedAt) return { error: NextResponse.json({ error: "banned" }, { status: 403 }) };
  if (!rateLimit(`goals:${user.id}`, 60, 60_000)) return { error: NextResponse.json({ error: "rate" }, { status: 429 }) };
  return { user };
}

async function list(userId: string) {
  return prisma.goal.findMany({
    where: { userId, day: dhakaDay() },
    orderBy: { createdAt: "asc" },
    select: { id: true, text: true, doneAt: true },
  });
}

export async function GET(req: Request) {
  const g = await guard(req);
  if (g.error) return g.error;
  return NextResponse.json({ goals: await list(g.user.id) });
}

export async function POST(req: Request) {
  const g = await guard(req);
  if (g.error) return g.error;
  const body = (await req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof body.text === "string" ? body.text.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  if (!text) return NextResponse.json({ error: "text" }, { status: 400 });
  const day = dhakaDay();
  const count = await prisma.goal.count({ where: { userId: g.user.id, day } });
  if (count >= MAX_GOALS_PER_DAY) return NextResponse.json({ error: "limit" }, { status: 400 });
  await prisma.goal.create({ data: { userId: g.user.id, day, text } });
  return NextResponse.json({ goals: await list(g.user.id) });
}

export async function PATCH(req: Request) {
  const g = await guard(req);
  if (g.error) return g.error;
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; done?: unknown };
  if (typeof body.id !== "string") return NextResponse.json({ error: "id" }, { status: 400 });
  await prisma.goal.updateMany({
    where: { id: body.id, userId: g.user.id },
    data: { doneAt: body.done === true ? new Date() : null },
  });
  return NextResponse.json({ goals: await list(g.user.id) });
}

export async function DELETE(req: Request) {
  const g = await guard(req);
  if (g.error) return g.error;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id" }, { status: 400 });
  await prisma.goal.deleteMany({ where: { id, userId: g.user.id } });
  return NextResponse.json({ goals: await list(g.user.id) });
}
