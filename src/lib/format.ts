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
