"use client";
import { useState } from "react";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";

export default function MeActions({ lang }: { lang: Lang }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="row">
      <a className="btn" href="/api/me/export">
        ⬇ {t(lang, "exportData")}
      </a>
      <button
        className="btn btn-danger"
        disabled={busy}
        onClick={async () => {
          if (!confirm(t(lang, "deleteConfirm"))) return;
          setBusy(true);
          await fetch("/api/me/delete", { method: "POST" });
          location.href = "/";
        }}
      >
        🗑 {t(lang, "deleteData")}
      </button>
    </div>
  );
}
