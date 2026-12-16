"use client";
import { useState } from "react";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";
import { useSocket } from "./useSocket.ts";

export default function LiveCounter({ lang, onRooms }: { lang: Lang; onRooms?: (r: Record<string, number>) => void }) {
  const [total, setTotal] = useState<number | null>(null);
  const { state } = useSocket(
    "lobby",
    (m) => {
      if (m.t === "hello" || m.t === "counts") {
        setTotal(m.total);
        onRooms?.(m.rooms);
      }
    },
    true,
  );
  return (
    <div className="live" aria-live="polite">
      <span className="pulse" aria-hidden />
      <span>
        {total === null
          ? t(lang, state === "offline" ? "offline" : "connecting")
          : total === 0
            ? t(lang, "liveNowZero")
            : t(lang, "liveNow", { n: total })}
      </span>
    </div>
  );
}
