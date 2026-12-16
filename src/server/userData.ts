import { prisma } from "./db.ts";
import { addDays, computeStreak, dhakaDay } from "../lib/day.ts";

const DAY_MS = 86_400_000;

export async function loadDashboard(userId: string) {
  const today = dhakaDay();
  // Keep lastSeenAt roughly current (drives the 12-month inactivity deletion), at most one write a day.
  await prisma.user.updateMany({ where: { id: userId, lastSeenAt: { lt: new Date(Date.now() - DAY_MS) } }, data: { lastSeenAt: new Date() } });
  const [goals, checkins] = await Promise.all([
    prisma.goal.findMany({ where: { userId, day: today }, orderBy: { createdAt: "asc" }, select: { id: true, text: true, doneAt: true } }),
    prisma.checkin.findMany({ where: { userId }, select: { day: true }, orderBy: { day: "desc" }, take: 800 }),
  ]);
  const days = checkins.map((c) => c.day);
  const from = addDays(today, -13);
  return {
    today,
    goals: goals.map((g) => ({ id: g.id, text: g.text, doneAt: g.doneAt?.toISOString() ?? null })),
    streak: computeStreak(days, today),
    last14: days.filter((d) => d >= from),
  };
}

/** Privacy-policy promise: accounts inactive for 12 months are deleted with all their data. */
export async function purgeInactive() {
  const cutoff = new Date(Date.now() - 365 * DAY_MS);
  const { count } = await prisma.user.deleteMany({ where: { lastSeenAt: { lt: cutoff } } });
  if (count) console.log(`[retention] deleted ${count} inactive account(s)`);
}

export type StudyStats = {
  total: number;
  today: number;
  week: number;
  month: number;
  days: number;
  sessions: number;
  since: string; // YYYY-MM
  from: string; // first day of last30
  last30: number[]; // seconds per day, oldest first
};

/** Daily study totals only (never times of day), from recorded sessions. */
export async function loadStats(userId: string, createdAt: Date): Promise<StudyStats> {
  const today = dhakaDay();
  const from = addDays(today, -29);
  const weekFrom = addDays(today, -6);
  const [byDay, sessions] = await Promise.all([
    prisma.studySession.groupBy({ by: ["day"], where: { userId, seconds: { gt: 0 } }, _sum: { seconds: true } }),
    prisma.studySession.count({ where: { userId, seconds: { gte: 60 } } }),
  ]);
  const perDay = new Map(byDay.map((r) => [r.day, r._sum.seconds ?? 0]));
  let total = 0;
  let week = 0;
  let month = 0;
  let days = 0;
  for (const [d, s] of perDay) {
    total += s;
    if (s >= 60) days++;
    if (d >= weekFrom) week += s;
    if (d >= from) month += s;
  }
  return {
    total,
    today: perDay.get(today) ?? 0,
    week,
    month,
    days,
    sessions,
    since: dhakaDay(createdAt).slice(0, 7),
    from,
    last30: Array.from({ length: 30 }, (_, i) => perDay.get(addDays(from, i)) ?? 0),
  };
}
