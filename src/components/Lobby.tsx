"use client";
import { useState } from "react";
import Link from "next/link";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";
import { ROOMS } from "@/lib/rooms.ts";
import LiveCounter from "./LiveCounter.tsx";

export default function Lobby({ lang }: { lang: Lang }) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  return (
    <section className="card">
      <LiveCounter lang={lang} onRooms={setCounts} />
      <h2 style={{ marginTop: 16 }}>{t(lang, "rooms")}</h2>
      <div className="rooms">
        {ROOMS.map((r) => (
          <Link key={r.slug} href={`/room/${r.slug}`} className="room-link">
            <span className="room-icon" aria-hidden>{r.icon}</span>
            <span className="room-name">
              <b>{lang === "bn" ? r.bn : r.en}</b>
              <span className="small muted">{lang === "bn" ? r.en : r.bn}</span>
            </span>
            <span className="room-count">{t(lang, "readingNow", { n: counts[r.slug] ?? 0 })}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
