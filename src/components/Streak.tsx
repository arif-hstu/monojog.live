"use client";
import { useState } from "react";
import { t } from "@/lib/i18n.ts";
import { num, type Lang } from "@/lib/format.ts";
import Avatar from "./Avatar.tsx";

export type StreakInfo = { current: number; best: number; checkedToday: boolean };

export default function Streak({
  lang,
  me,
  initial,
  last14,
  today,
}: {
  lang: Lang;
  me: { name: string; avatar: string; color: string };
  initial: StreakInfo;
  last14: string[];
  today: string;
}) {
  const [s, setS] = useState(initial);
  const [days, setDays] = useState(new Set(last14));
  const [busy, setBusy] = useState(false);

  const window14: string[] = [];
  const [y, m, d] = today.split("-").map(Number);
  for (let i = 13; i >= 0; i--) window14.push(new Date(Date.UTC(y, m - 1, d) - i * 86_400_000).toISOString().slice(0, 10));

  async function checkIn() {
    setBusy(true);
    try {
      const res = await fetch("/api/checkin", { method: "POST" });
      if (res.ok) {
        setS(await res.json());
        setDays((prev) => new Set(prev).add(today));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="me-row">
        <Avatar avatar={me.avatar} color={me.color} />
        <div style={{ flex: 1 }}>
          <div className="small muted">{me.name}</div>
          {s.current > 0 ? (
            <div className="streak-num">🔥 {t(lang, "streak", { n: s.current })}</div>
          ) : (
            <div style={{ fontWeight: 600 }}>{t(lang, "streakZero")}</div>
          )}
          {s.best > 1 && <div className="small muted">{t(lang, "bestStreak", { n: s.best })}</div>}
        </div>
      </div>
      <div className="dots" aria-label={t(lang, "last14")}>
        {window14.map((day) => (
          <span key={day} title={num(day, lang)} className={`dot${days.has(day) ? " on" : ""}${day === today ? " today" : ""}`} />
        ))}
      </div>
      <div className="row" style={{ marginTop: 12, justifyContent: "space-between" }}>
        <span className="small muted">{t(lang, "attendance")}</span>
        {s.checkedToday ? (
          <span className="btn btn-sm" style={{ color: "var(--green)", borderColor: "var(--green)" }}>
            {t(lang, "checkedIn")}
          </span>
        ) : (
          <button className="btn btn-sm btn-primary" disabled={busy} onClick={checkIn}>
            {t(lang, "checkIn")}
          </button>
        )}
      </div>
      {!s.checkedToday && <p className="small muted" style={{ marginBottom: 0 }}>{t(lang, "autoCheckinNote")}</p>}
    </section>
  );
}
