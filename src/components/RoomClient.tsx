"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { t } from "@/lib/i18n.ts";
import { durShort, type Lang } from "@/lib/format.ts";
import { CHEERS, PHRASES, REPORT_REASONS } from "@/lib/cheers.ts";
import type { Room } from "@/lib/rooms.ts";
import { useSocket, type FeedItem, type Member } from "./useSocket.ts";
import Camera from "./Camera.tsx";
import MyTimer from "./MyTimer.tsx";
import PushToggle from "./PushToggle.tsx";
import StudyStats, { type Stats } from "./StudyStats.tsx";

type Toast = { id: number; text: string };

export default function RoomClient({ lang, room, meId, cameraConsent }: { lang: Lang; room: Room; meId: string; cameraConsent: boolean }) {
  const [n, setN] = useState<number | null>(null);
  const [awayN, setAwayN] = useState(0);
  const [focusN, setFocusN] = useState(0);
  const [members, setMembers] = useState<Member[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [snaps, setSnaps] = useState<Record<string, string>>({});
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [card, setCard] = useState<Member | null>(null);
  const [sound, setSound] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [checkOpen, setCheckOpen] = useState(false);
  const [away, setAway] = useState(false);
  const [, setTick] = useState(0);
  const roomAt = useRef(Date.now());
  const toastId = useRef(0);
  const soundRef = useRef(false);
  soundRef.current = sound;

  const name = (m: { nameBn: string; nameEn: string }) => (lang === "bn" ? m.nameBn : m.nameEn);

  const toast = useCallback((text: string) => {
    const id = ++toastId.current;
    setToasts((ts) => [...ts.slice(-2), { id, text }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 3500);
  }, []);

  const { state, offset, send, sendBinary } = useSocket(room.slug, (m) => {
    switch (m.t) {
      case "room":
        setN(m.n);
        setAwayN(m.away);
        setFocusN(m.focusing);
        setMembers(m.members);
        roomAt.current = Date.now();
        break;
      case "feed":
        setFeed([...m.items].reverse());
        break;
      case "ev":
        setFeed((f) => [m, ...f].slice(0, 12));
        break;
      case "check":
        setCheckOpen(true);
        navigator.vibrate?.([200, 100, 200]);
        if (soundRef.current) chime();
        break;
      case "ok":
        setCheckOpen(false);
        setAway(false);
        break;
      case "away":
        setAway(m.v);
        if (m.v) setCheckOpen(false);
        break;
      case "snap":
        setSnaps((s) => {
          const next = { ...s };
          if (m.img) next[m.id] = m.img;
          else delete next[m.id];
          return next;
        });
        break;
      case "snaps":
        setSnaps(Object.fromEntries(m.items.map((x) => [x.id, x.img])));
        break;
      case "slow":
        toast(t(lang, "slowDown"));
        break;
      case "checkin":
        toast(`✅ ${t(lang, "checkedIn")}`);
        break;
    }
  });

  // Today's study minutes on tiles advance locally between updates.
  useEffect(() => {
    const id = setInterval(() => setTick((x) => x + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  // Tell the server whether the page is on screen: if not, "Still there?" also goes by notification.
  useEffect(() => {
    if (state !== "open") return;
    const report = () => send({ t: "vis", v: document.hidden ? 0 : 1 });
    report();
    document.addEventListener("visibilitychange", report);
    return () => document.removeEventListener("visibilitychange", report);
  }, [state, send]);

  const todaySec = (m: Member) => {
    const counting = !m.away && m.tm !== "b" && m.tm !== "p";
    return (m.td ?? 0) + (counting ? Math.floor((Date.now() - roomAt.current) / 1000) : 0);
  };

  useEffect(() => {
    setSound(localStorage.getItem("mj_sound") === "1");
    setQuiet(localStorage.getItem("mj_quiet") === "1");
  }, []);

  // "Still there?" — any tap/click anywhere, or any key (Space on a PC), answers it.
  useEffect(() => {
    if (!checkOpen && !away) return;
    const respond = (e: Event) => {
      if (e instanceof KeyboardEvent) {
        if (e.repeat) return;
        if (e.key === " ") e.preventDefault();
      }
      send({ t: "here" });
      if (checkOpen) toast(t(lang, "thanks"));
      setCheckOpen(false);
      setAway(false);
    };
    window.addEventListener("pointerdown", respond, { capture: true });
    window.addEventListener("keydown", respond, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", respond, { capture: true });
      window.removeEventListener("keydown", respond, { capture: true });
    };
  }, [checkOpen, away, send, toast, lang]);

  const me = members.find((m) => m.id === meId);
  const shown = [...(me ? [me] : []), ...members.filter((m) => m.id !== meId)];
  const total = n === null ? null : n + awayN;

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
            {n !== null && n > 0 && <span className="muted small"> · {t(lang, "focusingN", { n: focusN })}</span>}
            {awayN > 0 && <span className="muted small"> · {t(lang, "awayCount", { n: awayN })}</span>}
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
      {state === "removed" && (
        <div className="banner" role="alert">
          {t(lang, "removedTitle")}{" "}
          <button className="btn btn-sm btn-primary" onClick={() => location.reload()}>
            {t(lang, "rejoin")}
          </button>
        </div>
      )}
      {away && <div className="banner" role="alert">💤 {t(lang, "awayBanner")}</div>}
      {state === "offline" && <div className="status">{t(lang, "offline")}</div>}

      <section className="card">
        <MyTimer
          lang={lang}
          offset={offset}
          connected={state === "open"}
          send={send}
          onEvent={(e, breakMin) => {
            if (soundRef.current) chime();
            navigator.vibrate?.(200);
            toast(e === "break" ? t(lang, "breakStarted", { n: breakMin }) : t(lang, "breakOver"));
          }}
        />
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
        <p className="small muted center" style={{ margin: "6px 0 0" }}>{t(lang, "presenceNote")}</p>
        <PushToggle lang={lang} compact />
      </section>

      <section className="card">
        <h2>
          {t(lang, "whoIsHere")}
          <small>{t(lang, "noCamera")}</small>
        </h2>
        <div className="members">
          {shown.map((m) => {
            const isMe = m.id === meId;
            const label = `${name(m)}${isMe ? ` (${t(lang, "you")})` : ""}${m.away ? ` — ${t(lang, "awayLabel")}` : ""} · ${t(lang, "stTodayTile", { v: durShort(todaySec(m), lang) })}`;
            return (
              <button key={m.id} className={`member${isMe ? " me" : ""}${m.away ? " away" : ""}`} title={label} aria-label={label} onClick={() => !isMe && setCard(m)}>
                <Tile lang={lang} member={m} snap={snaps[m.id]} sec={todaySec(m)} />
                {m.away && <span className="zz" aria-hidden>💤</span>}
              </button>
            );
          })}
          {total !== null && total > shown.length && <span className="small muted" style={{ alignSelf: "center" }}>{t(lang, "andMore", { n: total - shown.length })}</span>}
        </div>
        <Camera lang={lang} consent={cameraConsent} sendBinary={sendBinary} send={send} connected={state === "open"} />
      </section>

      <section className="card">
        <h2>
          {t(lang, "cheers")}
          <label className="small muted row" style={{ gap: 6, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={quiet}
              onChange={(e) => {
                setQuiet(e.target.checked);
                localStorage.setItem("mj_quiet", e.target.checked ? "1" : "0");
              }}
            />
            🔕 {t(lang, "quietMode")}
          </label>
        </h2>
        <div className="cheers">
          {CHEERS.map((c, i) => (
            <button key={c.emoji} className="cheer-btn" title={c[lang]} aria-label={c[lang]} disabled={state !== "open"} onClick={() => send({ t: "cheer", i })}>
              {c.emoji}
            </button>
          ))}
        </div>
        <details className="say">
          <summary>
            💬 {t(lang, "sayTitle")} <span className="small muted">· {t(lang, "sayNote")}</span>
          </summary>
          <div className="chips">
            {PHRASES.map((p, i) => (
              <button key={p.en} className="chip" disabled={state !== "open"} onClick={() => send({ t: "say", i })}>
                {p[lang]}
              </button>
            ))}
          </div>
        </details>
      </section>

      <section className="card">
        <h2>{t(lang, "feedTitle")}</h2>
        {quiet ? (
          <p className="small muted" style={{ margin: 0 }}>{t(lang, "quietOnNote")}</p>
        ) : feed.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>{t(lang, "feedEmpty")}</p>
        ) : (
          <ul className="feed">
            {feed.slice(0, 8).map((f) => {
              const line = f.k === "c" ? CHEERS[f.i] : PHRASES[f.i];
              if (!line) return null;
              return (
                <li key={`${f.at}-${f.from.id}`}>
                  <span aria-hidden>{f.from.avatar}</span> <b>{f.from.id === meId ? t(lang, "you") : name(f.from)}</b>:{" "}
                  {f.k === "c" ? `${(line as (typeof CHEERS)[number]).emoji} ${line[lang]}` : line[lang]}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {card && <CardSheet lang={lang} target={card} room={room.slug} label={name(card)} snap={snaps[card.id]} offset={offset} onClose={(sent) => {
        setCard(null);
        if (sent) toast(t(lang, "reportSent"));
      }} />}

      {checkOpen && (
        <div className="check-overlay" role="alertdialog" aria-live="assertive">
          <div className="check-box">
            <div className="check-title">{t(lang, "checkTitle")}</div>
            <div>{t(lang, "checkHint")}</div>
            <div className="small" style={{ opacity: 0.8, marginTop: 8 }}>{t(lang, "checkWarn")}</div>
          </div>
        </div>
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

/**
 * Same-sized tile for everyone. Camera users show the server-blurred 32x24 photo (scaled up, so it
 * stays a blur); everyone else shows their avatar with a neutral "No photo" label.
 */
function Tile({ lang, member, snap, sec }: { lang: Lang; member: Member; snap?: string; sec?: number }) {
  const time = sec !== undefined && sec >= 60 ? <span className="tile-time">{durShort(sec, lang)}</span> : null;
  if (snap) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <span className="tile-wrap">
        <img className="snap tile" src={`data:image/png;base64,${snap}`} width={96} height={72} alt="" />
        <StatusDot member={member} />
        {time}
      </span>
    );
  }
  return (
    <span className="tile-wrap">
      <span className="tile tile-off" style={{ background: member.color }}>
        <span className="tile-emoji" aria-hidden>{member.avatar}</span>
        <span className="tile-label">{t(lang, "noPhoto")}</span>
      </span>
      <StatusDot member={member} />
      {time}
    </span>
  );
}

function StatusDot({ member }: { member: Member }) {
  const cls = member.away ? "idle" : member.tm === "f" ? "focus" : member.tm === "b" ? "break" : "idle";
  return <span className={`status-dot ${cls}`} aria-hidden />;
}

/** "Focusing · 12 min left" etc. for the card. */
function statusText(lang: Lang, m: Member, offset: number): string {
  if (m.tm === "f" && m.te) return t(lang, "statusFocus", { n: Math.max(1, Math.ceil((m.te - (Date.now() + offset)) / 60_000)) });
  if (m.tm === "b") return t(lang, "statusBreak");
  if (m.tm === "p") return t(lang, "statusPaused");
  return t(lang, "statusIdle");
}

type CardData = { streak: number; goalsTotal: number; goalsDone: number; stats?: Stats };

function CardSheet({ lang, target, room, label, snap, offset, onClose }: { lang: Lang; target: Member; room: string; label: string; snap?: string; offset: number; onClose: (sent: boolean) => void }) {
  const [data, setData] = useState<CardData | null>(null);
  const [reporting, setReporting] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/card/${encodeURIComponent(target.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => {});
  }, [target.id]);

  async function report(reason: string) {
    setBusy(true);
    await fetch("/api/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: target.id, reason, room }) }).catch(() => {});
    onClose(true);
  }

  return (
    <div className="sheet-bg" onClick={() => onClose(false)}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="me-row" style={{ marginBottom: 12 }}>
          <Tile lang={lang} member={target} snap={snap} />
          <div>
            <b>{label}</b>
            {target.away && <span className="small muted"> · 💤 {t(lang, "awayLabel")}</span>}
            <div className="small">{statusText(lang, target, offset)}</div>
            <div className="small muted">{t(lang, snap ? "cardCamOn" : "cardCamOff")}</div>
            {data && (
              <>
                <div className="small">{data.streak > 0 ? t(lang, "cardStreak", { n: data.streak }) : t(lang, "streakZero")}</div>
                <div className="small muted">{data.goalsTotal ? t(lang, "cardGoals", { d: data.goalsDone, n: data.goalsTotal }) : t(lang, "cardNoGoals")}</div>
              </>
            )}
          </div>
        </div>
        {data?.stats && (
          <div style={{ marginBottom: 12 }}>
            <h3 style={{ margin: "0 0 6px" }}>{t(lang, "stTitle")}</h3>
            <StudyStats lang={lang} stats={data.stats} />
          </div>
        )}
        {reporting ? (
          <>
            <h3>{t(lang, "reportTitle", { name: label })}</h3>
            <div className="opts">
              {REPORT_REASONS.map((r) => (
                <button key={r.key} className="btn btn-block" disabled={busy} onClick={() => report(r.key)}>
                  {r[lang]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <button className="btn btn-danger btn-block" style={{ marginBottom: 8 }} onClick={() => setReporting(true)}>
            🚩 {t(lang, "report")}
          </button>
        )}
        <button className="btn btn-ghost btn-block" onClick={() => onClose(false)}>
          {reporting ? t(lang, "cancel") : t(lang, "close")}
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
