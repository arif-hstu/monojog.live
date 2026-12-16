"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { t } from "@/lib/i18n.ts";
import { mmss, type Lang } from "@/lib/format.ts";
import { phaseAt, type Phase } from "@/lib/timer.ts";
import { CHEERS, REPORT_REASONS } from "@/lib/cheers.ts";
import type { Room } from "@/lib/rooms.ts";
import { useSocket, type Member } from "./useSocket.ts";
import Avatar from "./Avatar.tsx";

type Toast = { id: number; text: string };

export default function RoomClient({ lang, room, meId }: { lang: Lang; room: Room; meId: string }) {
  const [n, setN] = useState<number | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [reporting, setReporting] = useState<Member | null>(null);
  const [sound, setSound] = useState(false);
  const toastId = useRef(0);

  const name = (m: { nameBn: string; nameEn: string }) => (lang === "bn" ? m.nameBn : m.nameEn);

  function toast(text: string) {
    const id = ++toastId.current;
    setToasts((ts) => [...ts.slice(-2), { id, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3500);
  }

  const { state, offset, send } = useSocket(room.slug, (m) => {
    if (m.t === "room") {
      setN(m.n);
      setMembers(m.members);
    } else if (m.t === "cheer") {
      const c = CHEERS[m.i];
      if (c) toast(`${m.from.avatar} ${m.from.id === meId ? t(lang, "you") : name(m.from)}: ${c.emoji} ${c[lang]}`);
    } else if (m.t === "slow") {
      toast(t(lang, "slowDown"));
    } else if (m.t === "checkin") {
      toast(`✅ ${t(lang, "checkedIn")}`);
    }
  });

  useEffect(() => {
    setSound(localStorage.getItem("mj_sound") === "1");
  }, []);

  const others = members.filter((m) => m.id !== meId);
  const me = members.find((m) => m.id === meId);
  const shown = [...(me ? [me] : []), ...others];

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: "1.15rem" }}>
            {room.icon} {lang === "bn" ? room.bn : room.en}
          </div>
          <div className="live small" style={{ fontSize: "0.95rem" }}>
            <span className="pulse" aria-hidden />
            {n === null ? t(lang, state === "offline" ? "offline" : "connecting") : t(lang, "inRoom", { n })}
          </div>
        </div>
        <Link href="/" className="btn btn-sm">
          {t(lang, "leave")}
        </Link>
      </div>

      {state === "banned" && (
        <div className="banner">
          <b>{t(lang, "bannedTitle")}</b> — {t(lang, "bannedBody")}
        </div>
      )}
      {state === "offline" && <div className="status">{t(lang, "offline")}</div>}

      <section className="card">
        <Timer lang={lang} offset={offset} sound={sound} />
        <div className="row" style={{ justifyContent: "center" }}>
          <span className="small muted">{t(lang, "syncedNote")}</span>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => {
              const v = !sound;
              setSound(v);
              localStorage.setItem("mj_sound", v ? "1" : "0");
              if (v) chime();
            }}
          >
            🔔 {t(lang, "sound")}: {t(lang, sound ? "on" : "off")}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>
          {t(lang, "whoIsHere")}
          <small>{t(lang, "noCamera")}</small>
        </h2>
        <div className="members">
          {shown.map((m) => (
            <button
              key={m.id}
              className={`member${m.id === meId ? " me" : ""}`}
              title={m.id === meId ? `${name(m)} (${t(lang, "you")})` : name(m)}
              aria-label={m.id === meId ? `${name(m)} (${t(lang, "you")})` : `${name(m)} — ${t(lang, "report")}`}
              onClick={() => m.id !== meId && setReporting(m)}
            >
              <Avatar avatar={m.avatar} color={m.color} small />
            </button>
          ))}
          {n !== null && n > shown.length && <span className="small muted" style={{ alignSelf: "center" }}>{t(lang, "andMore", { n: n - shown.length })}</span>}
        </div>
      </section>

      <section className="card">
        <h2>{t(lang, "cheers")}</h2>
        <div className="cheers">
          {CHEERS.map((c, i) => (
            <button key={c.emoji} className="cheer-btn" title={c[lang]} aria-label={c[lang]} disabled={state !== "open"} onClick={() => send({ t: "cheer", i })}>
              {c.emoji}
            </button>
          ))}
        </div>
      </section>

      {reporting && (
        <ReportSheet
          lang={lang}
          target={reporting}
          room={room.slug}
          label={name(reporting)}
          onClose={(sent) => {
            setReporting(null);
            if (sent) toast(t(lang, "reportSent"));
          }}
        />
      )}

      <div className="toasts" aria-live="polite">
        {toasts.map((x) => (
          <div key={x.id} className="toast">
            {x.text}
          </div>
        ))}
      </div>
    </>
  );
}

function Timer({ lang, offset, sound }: { lang: Lang; offset: number; sound: boolean }) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const lastKind = useRef<Phase["kind"] | null>(null);

  useEffect(() => {
    const tick = () => {
      const p = phaseAt(Date.now() + offset);
      if (lastKind.current && lastKind.current !== p.kind) {
        if (sound) chime();
        navigator.vibrate?.(200);
      }
      lastKind.current = p.kind;
      setPhase(p);
      document.title = `${mmss(p.remainingMs, lang)} · ${t(lang, p.kind === "focus" ? "focus" : "break")} — ${t(lang, "brand")}`;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [offset, sound, lang]);

  if (!phase) return <div className="timer" style={{ height: 260 }} />;
  const r = 90;
  const c = 2 * Math.PI * r;
  const frac = 1 - phase.remainingMs / phase.totalMs;
  const color = phase.kind === "focus" ? "var(--green)" : "var(--amber)";
  return (
    <div className="timer" role="timer" aria-label={`${t(lang, phase.kind)} ${mmss(phase.remainingMs, lang)}`}>
      <svg viewBox="0 0 220 220">
        <circle cx="110" cy="110" r={r} fill="none" stroke="var(--line)" strokeWidth="10" />
        <circle
          cx="110"
          cy="110"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform="rotate(-90 110 110)"
        />
        <text x="110" y="118" textAnchor="middle" fontSize="40" fontWeight="700" fill="var(--ink)" style={{ fontVariantNumeric: "tabular-nums" }}>
          {mmss(phase.remainingMs, lang)}
        </text>
      </svg>
      <div className={`phase ${phase.kind}`}>{t(lang, phase.kind)}</div>
      <div className="small muted">{t(lang, phase.kind === "focus" ? "nextBreak" : "nextFocus")}</div>
    </div>
  );
}

function ReportSheet({ lang, target, room, label, onClose }: { lang: Lang; target: Member; room: string; label: string; onClose: (sent: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  async function report(reason: string) {
    setBusy(true);
    await fetch("/api/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: target.id, reason, room }) }).catch(() => {});
    onClose(true);
  }
  return (
    <div className="sheet-bg" onClick={() => onClose(false)}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3 className="row">
          <Avatar avatar={target.avatar} color={target.color} small /> {t(lang, "reportTitle", { name: label })}
        </h3>
        <div className="opts">
          {REPORT_REASONS.map((r) => (
            <button key={r.key} className="btn btn-block" disabled={busy} onClick={() => report(r.key)}>
              {r[lang]}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost btn-block" onClick={() => onClose(false)}>
          {t(lang, "cancel")}
        </button>
      </div>
    </div>
  );
}

let audioCtx: AudioContext | null = null;
/** A soft two-note chime generated in the browser: no audio files to download. */
function chime() {
  try {
    audioCtx ??= new AudioContext();
    const now = audioCtx.currentTime;
    [660, 880].forEach((f, i) => {
      const o = audioCtx!.createOscillator();
      const g = audioCtx!.createGain();
      o.frequency.value = f;
      o.type = "sine";
      g.gain.setValueAtTime(0.0001, now + i * 0.25);
      g.gain.exponentialRampToValueAtTime(0.15, now + i * 0.25 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.25 + 0.6);
      o.connect(g).connect(audioCtx!.destination);
      o.start(now + i * 0.25);
      o.stop(now + i * 0.25 + 0.65);
    });
  } catch {
    /* audio not available */
  }
}
