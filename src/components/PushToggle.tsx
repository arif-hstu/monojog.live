"use client";
import { useEffect, useState } from "react";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";

type S = "loading" | "unsupported" | "ios" | "denied" | "off" | "on" | "busy";

function keyBytes(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}
const post = (method: "POST" | "DELETE", body: unknown) =>
  fetch("/api/push", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/**
 * Opt-in Web Push for the "Still there?" check. In the room it is a small prompt that hides once
 * on or dismissed; on the "me" page it is a plain on/off switch.
 */
export default function PushToggle({ lang, compact = false }: { lang: Lang; compact?: boolean }) {
  const [s, setS] = useState<S>("loading");
  const [failed, setFailed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    (async () => {
      setDismissed(localStorage.getItem("mj_push_later") === "1");
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        return setS(ios ? "ios" : "unsupported");
      }
      if (Notification.permission === "denied") return setS("denied");
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub && Notification.permission === "granted") {
        setS("on");
        void post("POST", sub.toJSON()); // keep the server copy in sync
      } else setS("off");
    })().catch(() => setS("unsupported"));
  }, []);

  async function enable() {
    setS("busy");
    setFailed(false);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setS(perm === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const { key } = (await fetch("/api/push").then((r) => r.json())) as { key: string | null };
      if (!key) throw new Error("no key");
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      const r = await post("POST", sub.toJSON());
      if (!r.ok) throw new Error("save");
      setS("on");
    } catch {
      setFailed(true);
      setS("off");
    }
  }

  async function disable() {
    setS("busy");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await post("DELETE", { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
    } finally {
      setS("off");
    }
  }

  if (s === "loading") return null;

  if (compact) {
    if (s === "on" || dismissed || s === "denied") return null;
    return (
      <div className="push-box">
        <b>{t(lang, "pushTitle")}</b>
        <div className="small">{t(lang, s === "ios" ? "pushIos" : s === "unsupported" ? "pushUnsupported" : "pushExplain")}</div>
        {failed && <div className="small" style={{ color: "var(--amber)" }}>{t(lang, "pushFailed")}</div>}
        <div className="row" style={{ marginTop: 6 }}>
          {(s === "off" || s === "busy") && (
            <button className="btn btn-sm btn-primary" disabled={s === "busy"} onClick={enable}>
              {t(lang, "pushEnable")}
            </button>
          )}
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => {
              localStorage.setItem("mj_push_later", "1");
              setDismissed(true);
            }}
          >
            {t(lang, "later")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="small muted" style={{ marginTop: 0 }}>{t(lang, "pushExplain")}</p>
      {s === "on" && (
        <div className="row">
          <span className="small">{t(lang, "pushIsOn")}</span>
          <button className="btn btn-sm" onClick={disable}>{t(lang, "pushDisable")}</button>
        </div>
      )}
      {(s === "off" || s === "busy") && (
        <button className="btn btn-sm btn-primary" disabled={s === "busy"} onClick={enable}>
          {t(lang, "pushEnable")}
        </button>
      )}
      {s === "denied" && <p className="small">{t(lang, "pushDenied")}</p>}
      {s === "ios" && <p className="small">{t(lang, "pushIos")}</p>}
      {s === "unsupported" && <p className="small">{t(lang, "pushUnsupported")}</p>}
      {failed && <p className="small" style={{ color: "var(--amber)" }}>{t(lang, "pushFailed")}</p>}
    </div>
  );
}
