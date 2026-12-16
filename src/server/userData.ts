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
