// All "days" are calendar days in Bangladesh time (Asia/Dhaka, UTC+6, no DST).
const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** YYYY-MM-DD for the given instant, in Dhaka time. */
export function dhakaDay(d: Date = new Date()): string {
  return fmt.format(d);
}

/** Shift a YYYY-MM-DD string by n days. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/**
 * Current streak: consecutive checked-in days ending today, or ending yesterday
 * if the user has not checked in yet today (so the streak isn't "lost" at midnight).
 */
export function computeStreak(days: Iterable<string>, today: string = dhakaDay()): { current: number; best: number; checkedToday: boolean } {
  const set = new Set(days);
  const checkedToday = set.has(today);
  let cursor = checkedToday ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  const sorted = [...set].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return { current, best, checkedToday };
}
