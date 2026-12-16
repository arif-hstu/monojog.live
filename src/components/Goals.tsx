"use client";
import { useState } from "react";
import { t } from "@/lib/i18n.ts";
import { GOAL_PRESETS } from "@/lib/cheers.ts";
import type { Lang } from "@/lib/format.ts";

export type GoalItem = { id: string; text: string; doneAt: string | null };

export default function Goals({ lang, initial }: { lang: Lang; initial: GoalItem[] }) {
  const [goals, setGoals] = useState<GoalItem[]>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(method: string, body?: unknown, query = "") {
    setBusy(true);
    try {
      const res = await fetch(`/api/goals${query}`, {
        method,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.ok) setGoals((await res.json()).goals);
    } finally {
      setBusy(false);
    }
  }

  const done = goals.filter((g) => g.doneAt).length;
  const unusedPresets = GOAL_PRESETS.filter((p) => !goals.some((g) => g.text === p[lang] || g.text === p.bn || g.text === p.en));
  const full = goals.length >= 6;

  return (
    <section className="card">
      <h2>
        {t(lang, "goals")}
        <small>{goals.length ? t(lang, "goalsDone", { d: done, n: goals.length }) : t(lang, "goalsPrivate")}</small>
      </h2>
      {goals.length === 0 && <p className="muted small" style={{ marginTop: 0 }}>{t(lang, "noGoals")}</p>}
      <ul className="goals">
        {goals.map((g) => (
          <li key={g.id}>
            <label>
              <input type="checkbox" checked={!!g.doneAt} disabled={busy} onChange={(e) => call("PATCH", { id: g.id, done: e.target.checked })} />
              <span className={g.doneAt ? "done" : ""}>{g.text}</span>
            </label>
            <button className="btn btn-sm btn-ghost" aria-label={t(lang, "remove")} disabled={busy} onClick={() => call("DELETE", undefined, `?id=${g.id}`)}>
              ✕
            </button>
          </li>
        ))}
      </ul>
      {!full && (
        <>
          <form
            className="goal-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              void call("POST", { text }).then(() => setText(""));
            }}
          >
            <input value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder={t(lang, "goalPlaceholder")} aria-label={t(lang, "goalPlaceholder")} />
            <button className="btn btn-primary" disabled={busy || !text.trim()}>
              {t(lang, "addGoal")}
            </button>
          </form>
          {unusedPresets.length > 0 && (
            <div className="chips" aria-label={t(lang, "pickPreset")}>
              {unusedPresets.slice(0, 6).map((p) => (
                <button key={p.en} className="chip" disabled={busy} onClick={() => call("POST", { text: p[lang] })}>
                  + {p[lang]}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
