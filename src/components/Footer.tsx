import Link from "next/link";
import { t } from "@/lib/i18n.ts";
import { num, type Lang } from "@/lib/format.ts";

// Numbers checked Dec 2026. Re-verify periodically.
const HELPLINES = [
  { key: "helpKpr" as const, tel: "09612119911", show: "09612-119911" },
  { key: "helpEmergency" as const, tel: "999", show: "999" },
  { key: "helpWomen" as const, tel: "109", show: "109" },
];

export default function Footer({ lang }: { lang: Lang }) {
  return (
    <footer>
      <div className="wrap">
        <h3>{t(lang, "helpTitle")}</h3>
        <div>{t(lang, "helpBody")}</div>
        <ul>
          {HELPLINES.map((h) => (
            <li key={h.key}>
              {t(lang, h.key)}: <a href={`tel:${h.tel}`}>{num(h.show, lang)}</a>
            </li>
          ))}
        </ul>
        <div className="foot-links">
          <Link href="/privacy">{t(lang, "privacy")}</Link>
          <Link href="/rules">{t(lang, "rules")}</Link>
          <span>© {num(2026, lang)} {t(lang, "brand")}</span>
        </div>
      </div>
    </footer>
  );
}
