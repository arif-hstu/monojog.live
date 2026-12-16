import type { Metadata } from "next";
import { prisma } from "@/server/db.ts";
import { isAdmin } from "@/server/admin.ts";
import { addDays, dhakaDay } from "@/lib/day.ts";
import { REPORT_REASONS } from "@/lib/cheers.ts";

export const metadata: Metadata = { title: "Admin — Monojog", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type DayRow = { day: string; users: bigint };

export default async function Admin() {
  if (!(await isAdmin())) {
    return (
      <section className="card">
        <h2>Admin</h2>
        <form method="post" action="/api/admin/login" className="goal-form">
          <input type="password" name="token" placeholder="Admin token" autoComplete="current-password" required />
          <button className="btn btn-primary">Log in</button>
        </form>
      </section>
    );
  }

  const today = dhakaDay();
  const from14 = addDays(today, -13);
  const from7 = addDays(today, -6);

  // A user is "active" on a day if they checked in or opened a room that day.
  const [dau, perUser7, sessionAgg, totals, openReports, banned, hub] = await Promise.all([
    prisma.$queryRaw<DayRow[]>`
      SELECT day, COUNT(DISTINCT "userId") AS users FROM (
        SELECT "userId", day FROM "StudySession" WHERE day >= ${from14}
        UNION SELECT "userId", day FROM "Checkin" WHERE day >= ${from14}
      ) a GROUP BY day ORDER BY day DESC`,
    prisma.$queryRaw<{ days: bigint; users: bigint }[]>`
      SELECT days, COUNT(*) AS users FROM (
        SELECT "userId", COUNT(DISTINCT day) AS days FROM (
          SELECT "userId", day FROM "StudySession" WHERE day >= ${from7}
          UNION SELECT "userId", day FROM "Checkin" WHERE day >= ${from7}
        ) a GROUP BY "userId"
      ) b GROUP BY days ORDER BY days DESC`,
    prisma.$queryRaw<{ day: string; avg: number | null; n: bigint }[]>`
      SELECT day, AVG(seconds)::float AS avg, COUNT(*) AS n FROM "StudySession"
      WHERE day >= ${from14} AND seconds >= 60 GROUP BY day`,
    Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } } }),
      prisma.report.count({ where: { createdAt: { gte: new Date(Date.now() - 7 * 24 * 3600_000) } } }),
    ]),
    prisma.report.findMany({
      where: { resolvedAt: null },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { reported: { select: { id: true, nameEn: true, avatar: true, bannedAt: true, banReason: true } } },
    }),
    prisma.user.findMany({ where: { bannedAt: { not: null } }, orderBy: { bannedAt: "desc" }, take: 50, select: { id: true, nameEn: true, avatar: true, bannedAt: true, banReason: true } }),
    Promise.resolve((globalThis as unknown as { __monojogHub?: { counts: () => { total: number; rooms: Record<string, number> } } }).__monojogHub?.counts()),
  ]);

  const [userTotal, newUsers24h, reports7d] = totals;
  const activeLast7 = perUser7.reduce((s, r) => s + Number(r.users), 0);
  const returning5of7 = perUser7.filter((r) => Number(r.days) >= 5).reduce((s, r) => s + Number(r.users), 0);
  const avgByDay = new Map(sessionAgg.map((r) => [r.day, r]));
  const allSessions = sessionAgg.filter((r) => r.day >= from7);
  const n7 = allSessions.reduce((s, r) => s + Number(r.n), 0);
  const avg7 = n7 ? allSessions.reduce((s, r) => s + (r.avg ?? 0) * Number(r.n), 0) / n7 : 0;

  const grouped = new Map<string, { user: (typeof openReports)[number]["reported"]; reasons: Record<string, number>; reporters: Set<string>; last: Date }>();
  for (const r of openReports) {
    const g = grouped.get(r.reportedId) ?? { user: r.reported, reasons: {}, reporters: new Set(), last: r.createdAt };
    g.reasons[r.reason] = (g.reasons[r.reason] ?? 0) + 1;
    g.reporters.add(r.reporterId);
    grouped.set(r.reportedId, g);
  }
  const reasonLabel = (k: string) => REPORT_REASONS.find((x) => x.key === k)?.en ?? k;

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <h1 style={{ margin: 0, fontSize: "1.3rem" }}>Admin</h1>
        <form method="post" action="/api/admin/action">
          <input type="hidden" name="action" value="logout" />
          <button className="btn btn-sm">Log out</button>
        </form>
      </div>

      <div className="kpis" style={{ marginBottom: 14 }}>
        <div className="kpi"><span className="small muted">Online now</span><b>{hub?.total ?? "—"}</b></div>
        <div className="kpi"><span className="small muted">Returning 5 of 7 days</span><b>{returning5of7}</b><span className="small muted">goal: 30</span></div>
        <div className="kpi"><span className="small muted">Active last 7 days</span><b>{activeLast7}</b><span className="small muted">return rate {activeLast7 ? Math.round((returning5of7 / activeLast7) * 100) : 0}%</span></div>
        <div className="kpi"><span className="small muted">Avg session (7d)</span><b>{Math.round(avg7 / 60)} min</b></div>
        <div className="kpi"><span className="small muted">Users total</span><b>{userTotal}</b><span className="small muted">+{newUsers24h} in 24h</span></div>
        <div className="kpi"><span className="small muted">Reports (7d)</span><b>{reports7d}</b></div>
      </div>

      <section className="card">
        <h2>Open reports</h2>
        {grouped.size === 0 ? (
          <p className="muted small">None.</p>
        ) : (
          <table className="stats">
            <thead><tr><th>User</th><th>Reasons</th><th>Reporters</th><th /></tr></thead>
            <tbody>
              {[...grouped.entries()].map(([id, g]) => (
                <tr key={id}>
                  <td>{g.user.avatar} {g.user.nameEn}{g.user.bannedAt && <div className="small" style={{ color: "var(--red)" }}>banned ({g.user.banReason})</div>}</td>
                  <td className="small">{Object.entries(g.reasons).map(([k, n]) => `${reasonLabel(k)} ×${n}`).join(", ")}</td>
                  <td>{g.reporters.size}</td>
                  <td>
                    <div className="row">
                      {!g.user.bannedAt && <AdminButton action="ban" userId={id} label="Ban" danger />}
                      {g.user.bannedAt && <AdminButton action="unban" userId={id} label="Unban" />}
                      <AdminButton action="dismiss" userId={id} label="Dismiss" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h2>Daily active users (14 days)</h2>
        <table className="stats">
          <thead><tr><th>Day</th><th>Active users</th><th>Sessions ≥1 min</th><th>Avg session</th></tr></thead>
          <tbody>
            {Array.from({ length: 14 }, (_, i) => addDays(today, -i)).map((day) => {
              const a = avgByDay.get(day);
              return (
                <tr key={day}>
                  <td>{day}</td>
                  <td>{Number(dau.find((r) => r.day === day)?.users ?? 0)}</td>
                  <td>{Number(a?.n ?? 0)}</td>
                  <td>{a?.avg ? `${Math.round(a.avg / 60)} min` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>Active days in last 7 (users)</h2>
        <table className="stats">
          <thead><tr><th>Days active</th><th>Users</th></tr></thead>
          <tbody>{perUser7.map((r) => <tr key={String(r.days)}><td>{Number(r.days)}</td><td>{Number(r.users)}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="card">
        <h2>Banned users</h2>
        {banned.length === 0 ? <p className="muted small">None.</p> : (
          <table className="stats">
            <tbody>
              {banned.map((u) => (
                <tr key={u.id}>
                  <td>{u.avatar} {u.nameEn}</td>
                  <td className="small">{u.banReason} · {u.bannedAt?.toISOString().slice(0, 16).replace("T", " ")}</td>
                  <td><AdminButton action="unban" userId={u.id} label="Unban" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function AdminButton({ action, userId, label, danger }: { action: string; userId: string; label: string; danger?: boolean }) {
  return (
    <form method="post" action="/api/admin/action">
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="userId" value={userId} />
      <button className={`btn btn-sm${danger ? " btn-danger" : ""}`}>{label}</button>
    </form>
  );
}
