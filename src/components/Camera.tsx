"use client";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";

const INTERVAL_MS = 45_000;
const W = 160;
const H = 120;

/**
 * Opt-in "blurred photo" mode. The browser sends one small JPEG every 45 s; the SERVER reduces it
 * to a 32x24 grayscale blur before anyone else sees it (a modified client cannot skip that step).
 * No video stream, no audio; nothing is kept on the device or the server.
 */
export default function Camera({
  lang,
  consent: initialConsent,
  sendBinary,
  send,
  connected,
}: {
  lang: Lang;
  consent: boolean;
  sendBinary: (d: Blob) => void;
  send: (m: unknown) => void;
  connected: boolean;
}) {
  const [consent, setConsent] = useState(initialConsent);
  const [asking, setAsking] = useState(false);
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  const stream = useRef<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const sendRef = useRef(sendBinary);
  sendRef.current = sendBinary;

  function stop() {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    setOn(false);
    send({ t: "camoff" });
  }

  async function start() {
    setError("");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: "user", frameRate: { max: 5 } },
        audio: false,
      });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play().catch(() => {});
      }
      setOn(true);
    } catch {
      setError(t(lang, "camFailed"));
    }
  }

  // Capture loop: first frame after 2 s, then every 45 s.
  useEffect(() => {
    if (!on || !connected) return;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const capture = () => {
      const v = video.current;
      if (!v || !ctx || v.readyState < 2 || document.hidden) return;
      const vw = v.videoWidth || W;
      const vh = v.videoHeight || H;
      const scale = Math.max(W / vw, H / vh);
      const sw = W / scale;
      const sh = H / scale;
      ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H);
      canvas.toBlob((b) => b && sendRef.current(b), "image/jpeg", 0.6);
    };
    const first = setTimeout(capture, 2000);
    const id = setInterval(capture, INTERVAL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [on, connected]);

  useEffect(() => () => stream.current?.getTracks().forEach((tr) => tr.stop()), []);

  return (
    <div style={{ marginTop: 12 }}>
      <video ref={video} muted playsInline style={{ display: "none" }} />
      {on ? (
        <div className="row">
          <button className="btn btn-sm" onClick={stop}>
            {t(lang, "camStop")}
          </button>
          <span className="small muted">● {t(lang, "camLive")}</span>
        </div>
      ) : (
        <button className="btn btn-sm btn-ghost" onClick={() => (consent ? start() : setAsking(true))}>
          {t(lang, "camStart")}
        </button>
      )}
      {error && <div className="small" style={{ color: "var(--red)" }}>{error}</div>}

      {asking && (
        <div className="sheet-bg" onClick={() => setAsking(false)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{t(lang, "camTitle")}</h3>
            <ul className="features small">
              <li>{t(lang, "camExplain1")}</li>
              <li>{t(lang, "camExplain2")}</li>
              <li>{t(lang, "camExplain3")}</li>
              <li>{t(lang, "camExplain4")}</li>
            </ul>
            <button
              className="btn btn-primary btn-block"
              style={{ marginBottom: 8 }}
              onClick={async () => {
                const r = await fetch("/api/camera-consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agree: true }) });
                if (r.ok) {
                  setConsent(true);
                  setAsking(false);
                  void start();
                }
              }}
            >
              {t(lang, "camAgree")}
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => setAsking(false)}>
              {t(lang, "cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
