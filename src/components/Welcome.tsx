"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";
import LiveCounter from "./LiveCounter.tsx";

export default function Welcome({ lang }: { lang: Lang }) {
  const router = useRouter();
  const [agree, setAgree] = useState(false);
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function start() {
    setBusy(true);
    setErr("");
    const res = await fetch("/api/consent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agree, adult }),
    });
    if (res.ok) router.refresh();
    else {
      setErr(res.status === 429 ? "Too many attempts. Try later." : "Error");
      setBusy(false);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>{t(lang, "welcomeTitle")}</h1>
        <p className="muted" style={{ fontStyle: "italic" }}>“{t(lang, "tagline")}”</p>
        <p>{t(lang, "welcomeLead")}</p>
      </section>
      <section className="card">
        <LiveCounter lang={lang} />
        <ul className="features">
          <li>{t(lang, "w1")}</li>
          <li>{t(lang, "w2")}</li>
          <li>{t(lang, "w3")}</li>
          <li>{t(lang, "w4")}</li>
        </ul>
      </section>
      <section className="card consent">
        <h2>{t(lang, "consentTitle")}</h2>
        <p className="small" style={{ marginTop: 0 }}>{t(lang, "consentBody")}</p>
        <label>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            {t(lang, "consentAgree")} (<Link href="/privacy">{t(lang, "privacy")}</Link>, <Link href="/rules">{t(lang, "rules")}</Link>)
          </span>
        </label>
        <label>
          <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          <span>{t(lang, "consentAge")}</span>
        </label>
        <button className="btn btn-primary btn-block" disabled={!agree || !adult || busy} onClick={start}>
          {t(lang, "start")}
        </button>
        {err && <p className="small" style={{ color: "var(--red)" }}>{err}</p>}
      </section>
    </>
  );
}
