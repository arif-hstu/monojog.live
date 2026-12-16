"use client";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n.ts";
import { mmss, type Lang } from "@/lib/format.ts";
import { IDLE_TIMER, PRESETS, advance, type TimerState } from "@/lib/timer.ts";

const KEY = "mj_timer";
const MIN = 60_000;

function load(): TimerState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s && typeof s.m === "string" && typeof s.p === "number" && PRESETS[s.p]) return s;
  } catch {
    /* ignore */
  }
  return IDLE_TIMER;
}

/**
 * Personal Pomodoro. Times are kept on the server clock (Date.now() + offset) so others see an
 * accurate "n min left". The state survives reloads and room changes via localStorage.
 */
export default function MyTimer({
  lang,
  offset,
  connected,
  send,
  onEvent,
}: {
  lang: Lang;
  offset: number;
  connected: boolean;
  send: (m: unknown) => void;
  onEvent: (e: "break" | "done", breakMin: number) => void;
}) {
  const [state, setState] = useState<TimerState | null>(null);
  const [now, setNow] = useState(() => Date.now() + offset);
  const stateRef = useRef<TimerState | null>(null);
  const eventRef = useRef(onEvent);
  eventRef.current = onEvent;

  const commit = (s: TimerState) => {
    stateRef.current = s;
    setState(s);
    localStorage.setItem(KEY, JSON.stringify(s));
    send({ t: "timer", s });
  };

  useEffect(() => {
    const s = advance(load(), Date.now() + offset).state;
    stateRef.current = s;
    setState(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tell the server our state whenever the socket (re)connects.
  useEffect(() => {
    // y: 1 marks an automatic re-sync, which does not count as answering "Still there?".
    if (connected && stateRef.current) send({ t: "timer", s: stateRef.current, y: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  useEffect(() => {
    const id = setInterval(() => {
      const n = Date.now() + offset;
      setNow(n);
      const s = stateRef.current;
      if (!s) return;
      const adv = advance(s, n);
      if (adv.event) {
        commit(adv.state);
        eventRef.current(adv.event, (PRESETS[s.p] ?? PRESETS[0]).b);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [offset, send]);

  useEffect(() => {
    if (!state) return;
    const left = state.m === "f" || state.m === "b" ? Math.max(0, (state.e ?? now) - now) : state.m === "p" ? state.r ?? 0 : 0;
    const label = state.m === "i" ? t(lang, "timerReady") : state.m === "p" ? t(lang, "paused") : t(lang, state.m === "f" ? "focus" : "break");
    document.title = state.m === "i" ? `${t(lang, "brand")}` : `${mmss(left, lang)} · ${label} — ${t(lang, "brand")}`;
  }, [state, now, lang]);

  if (!state) return <div className="timer" style={{ height: 300 }} />;

  const preset = PRESETS[state.p] ?? PRESETS[0];
  const total = (state.m === "b" ? preset.b : preset.f) * MIN;
  const left = state.m === "f" || state.m === "b" ? Math.max(0, (state.e ?? now) - now) : state.m === "p" ? state.r ?? total : total;
  const frac = state.m === "i" ? 0 : 1 - left / total;
  const r = 90;
  const c = 2 * Math.PI * r;
  const color = state.m === "b" ? "var(--amber)" : state.m === "i" ? "var(--line)" : "var(--green)";
  const kindClass = state.m === "b" ? "break" : "focus";
  const label = state.m === "i" ? t(lang, "timerReady") : state.m === "p" ? t(lang, "paused") : t(lang, state.m === "f" ? "focus" : "break");

  return (
    <div className="timer" role="timer" aria-label={`${label} ${mmss(left, lang)}`}>
      <div className="small muted" style={{ marginBottom: 4 }}>{t(lang, "myTimer")}</div>
      <svg viewBox="0 0 220 220">
        <circle cx="110" cy="110" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
        <circle cx="110" cy="110" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 110 110)" />
        <text x="110" y="118" textAnchor="middle" fontSize="40" fontWeight="700" fill="var(--ink)" style={{ fontVariantNumeric: "tabular-nums" }}>
          {mmss(left, lang)}
        </text>
      </svg>
      <div className={`phase ${kindClass}`}>{label}</div>

      {state.m === "i" && (
        <>
          <div className="chips" role="radiogroup" aria-label={t(lang, "myTimer")} style={{ justifyContent: "center" }}>
            {PRESETS.map((p, i) => (
              <button key={i} role="radio" aria-checked={state.p === i} className={`chip${state.p === i ? " chip-on" : ""}`} onClick={() => {
                  const s = { ...state, p: i };
                  stateRef.current = s;
                  setState(s);
                  localStorage.setItem(KEY, JSON.stringify(s));
                }}>
                {t(lang, "minutesShort", { f: p.f, b: p.b })}
              </button>
            ))}
          </div>
          <button className="btn btn-primary" style={{ marginTop: 10, minWidth: 180 }} onClick={() => commit({ m: "f", e: Date.now() + offset + preset.f * MIN, r: null, p: state.p })}>
            {t(lang, "startFocus")}
          </button>
        </>
      )}
      {state.m === "f" && (
        <>
          <div className="small muted">{t(lang, "nextBreak", { n: preset.b })}</div>
          <div className="row" style={{ marginTop: 10, justifyContent: "center" }}>
            <button className="btn btn-sm" onClick={() => commit({ m: "p", e: null, r: left, p: state.p })}>{t(lang, "pauseBtn")}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => commit({ ...IDLE_TIMER, p: state.p })}>{t(lang, "stopBtn")}</button>
          </div>
        </>
      )}
      {state.m === "p" && (
        <div className="row" style={{ marginTop: 10, justifyContent: "center" }}>
          <button className="btn btn-sm btn-primary" onClick={() => commit({ m: "f", e: Date.now() + offset + (state.r ?? 0), r: null, p: state.p })}>{t(lang, "resumeBtn")}</button>
          <button className="btn btn-sm btn-ghost" onClick={() => commit({ ...IDLE_TIMER, p: state.p })}>{t(lang, "stopBtn")}</button>
        </div>
      )}
      {state.m === "b" && (
        <>
          <div className="small muted">{t(lang, "nextFocus")}</div>
          <div className="row" style={{ marginTop: 10, justifyContent: "center" }}>
            <button className="btn btn-sm" onClick={() => commit({ m: "f", e: Date.now() + offset + preset.f * MIN, r: null, p: state.p })}>{t(lang, "skipBreak")}</button>
            <button className="btn btn-sm btn-ghost" onClick={() => commit({ ...IDLE_TIMER, p: state.p })}>{t(lang, "stopBtn")}</button>
          </div>
        </>
      )}
    </div>
  );
}
