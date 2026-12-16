const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export type Lang = "bn" | "en";

export function num(n: number | string, lang: Lang): string {
  const s = String(n);
  return lang === "bn" ? s.replace(/\d/g, (d) => BN_DIGITS[Number(d)]) : s;
}

export function mmss(ms: number, lang: Lang): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return num(`${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`, lang);
}

/** Study duration: "২ ঘ. ১০ মি." / "2 h 10 m". */
export function dur(sec: number, lang: Lang): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (lang === "bn") return h ? (mm ? `${num(h, lang)} ঘ. ${num(mm, lang)} মি.` : `${num(h, lang)} ঘণ্টা`) : `${num(m, lang)} মি.`;
  return h ? (mm ? `${h} h ${mm} m` : `${h} h`) : `${m} min`;
}

/** Compact form for small tiles: "১ঘ ২০মি" / "1h 20m". */
export function durShort(sec: number, lang: Lang): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (lang === "bn") return h ? `${num(h, lang)}ঘ ${num(mm, lang)}মি` : `${num(m, lang)}মি`;
  return h ? `${h}h ${mm}m` : `${m}m`;
}
