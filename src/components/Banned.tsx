import Link from "next/link";
import { t } from "@/lib/i18n.ts";
import type { Lang } from "@/lib/format.ts";

export default function Banned({ lang }: { lang: Lang }) {
  return (
    <section className="card">
      <h2>{t(lang, "bannedTitle")}</h2>
      <p>{t(lang, "bannedBody")}</p>
      <Link href="/me" className="btn">{t(lang, "yourData")}</Link>
    </section>
  );
}
