import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { currentLang } from "@/server/session.ts";
import { t } from "@/lib/i18n.ts";
import LangToggle from "@/components/LangToggle.tsx";
import Footer from "@/components/Footer.tsx";

export const metadata: Metadata = {
  title: "মনোযোগ · Monojog — অনলাইন পাঠাগার",
  description: "চুপচাপ পড়ি, চাকরি হবে। বিসিএস, ব্যাংক ও চাকরিপ্রার্থীদের জন্য অনলাইন পাঠাগার।",
  robots: { index: true, follow: true },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "মনোযোগ", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2f6f62",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang}>
      <body>
        <header className="topbar">
          <div className="wrap">
            <Link href="/" className="logo">
              <span className="logo-dot" aria-hidden />
              {t(lang, "brand")}
            </Link>
            <nav className="nav">
              <LangToggle lang={lang} />
              <Link href="/me" className="btn btn-sm btn-ghost">
                {t(lang, "me")}
              </Link>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <Footer lang={lang} />
      </body>
    </html>
  );
}
