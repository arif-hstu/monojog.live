"use client";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/format.ts";

export default function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const next: Lang = lang === "bn" ? "en" : "bn";
  return (
    <button
      className="btn btn-sm btn-ghost"
      aria-label={next === "en" ? "Switch to English" : "বাংলায় দেখুন"}
      onClick={() => {
        document.cookie = `mj_lang=${next}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
    >
      {next === "en" ? "EN" : "বাং"}
    </button>
  );
}
