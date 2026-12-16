"use client";
import { useState } from "react";
import { t } from "@/lib/i18n.ts";
import { dur, type Lang } from "@/lib/format.ts";
import { addDays } from "@/lib/day.ts";

export type Stats = {
  total: number;
  today: number;
  week: number;
  month: number;
  days: number;
  sessions: number;
  since: string;
  from: string;
  last30: number[];
};

const dayLabel = (day: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const monthLabel = (ym: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

/** Lichess-style study record: headline numbers, a 30-day bar chart and a table view. */
export default function StudyStats({ lang, stats }: { lang: Lang; stats: Stats }) {
  const tiles: [string, number][] = [
    [t(lang, "stToday"), stats.today],
    [t(lang, "stWeek"), stats.week],
    [t(lang, "stMonth"), stats.month],
    [t(lang, "stTotal"), stats.total],
  ];
  return (
    <div className="stats">
      <div className="stat-grid">
        {tiles.map(([label, v]) => (
          <div key={label} className="stat">
            <div className="stat-v">{dur(v, lang)}</div>
            <div className="stat-l">{label}</div>
          </div>
        ))}
      </div>
      <StudyChart lang={lang} from={stats.from} values={stats.last30} />
      <div className="small muted" style={{ marginTop: 6 }}>
        {t(lang, "stLine", { d: stats.days, s: stats.sessions, since: monthLabel(stats.since, lang) })}
      </div>
      {stats.last30.some((v) => v > 0) && (
        <details className="small" style={{ marginTop: 4 }}>
          <summary className="muted">{t(lang, "stTable")}</summary>
          <table className="st-table">
            <thead>
              <tr>
                <th>{t(lang, "stColDay")}</th>
                <th>{t(lang, "stColTime")}</th>
              </tr>
            </thead>
            <tbody>
              {stats.last30
                .map((v, i) => [addDays(stats.from, i), v] as const)
                .filter(([, v]) => v > 0)
                .reverse()
                .map(([d, v]) => (
                  <tr key={d}>
                    <td>{dayLabel(d, lang)}</td>
                    <td>{dur(v, lang)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}

function StudyChart({ lang, from, values }: { lang: Lang; from: string; values: number[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(...values, 0);
  const H = 64;
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - r.left) / r.width) * values.length);
    setSel(Math.min(values.length - 1, Math.max(0, i)));
  };
  const readout = sel === null ? t(lang, "stChart") : `${dayLabel(addDays(from, sel), lang)} · ${dur(values[sel], lang)}`;
  return (
    <div className="chart-box">
      <div className="chart-head">
        <span>{readout}</span>
        {max > 0 && <span className="muted">{t(lang, "stMax", { v: dur(max, lang) })}</span>}
      </div>
      <div
        className={`chart${sel !== null ? " has-sel" : ""}`}
        style={{ height: H }}
        role="img"
        aria-label={`${t(lang, "stChart")}. ${t(lang, "stMonth")}: ${dur(values.reduce((a, b) => a + b, 0), lang)}`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setSel(null)}
      >
        {values.map((v, i) => (
          <div key={i} className={`bar${sel === i ? " sel" : ""}`}>
            {v > 0 ? <span className="fill" style={{ height: Math.max(4, Math.round((v / max) * H)) }} /> : <span className="stub" />}
          </div>
        ))}
      </div>
      <div className="chart-axis">
        <span>{dayLabel(from, lang)}</span>
        <span>{t(lang, "stAxisToday")}</span>
      </div>
      {max === 0 && <div className="small muted">{t(lang, "stNone")}</div>}
    </div>
  );
}
