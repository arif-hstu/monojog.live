import { redirect } from "next/navigation";
import { currentLang, currentUser } from "@/server/session.ts";
import { t } from "@/lib/i18n.ts";
import { num } from "@/lib/format.ts";
import Avatar from "@/components/Avatar.tsx";
import MeActions from "@/components/MeActions.tsx";
import StudyStats from "@/components/StudyStats.tsx";
import PushToggle from "@/components/PushToggle.tsx";
import { loadStats } from "@/server/userData.ts";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const [lang, user] = await Promise.all([currentLang(), currentUser()]);
  if (!user) redirect("/");
  const stats = await loadStats(user.id, user.createdAt);
  return (
    <>
      <section className="card">
        <h2>{t(lang, "yourIdentity")}</h2>
        <div className="me-row">
          <Avatar avatar={user.avatar} color={user.color} />
          <div>
            <b>{user.nameBn}</b>
            <div className="small muted">{user.nameEn}</div>
          </div>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>{t(lang, "identityNote")}</p>
      </section>
      <section className="card">
        <h2>{t(lang, "stTitle")}</h2>
        <StudyStats lang={lang} stats={stats} />
        <p className="small muted" style={{ marginBottom: 0 }}>{t(lang, "stNote")}</p>
      </section>
      <section className="card">
        <h2>{t(lang, "pushMeTitle")}</h2>
        <PushToggle lang={lang} />
      </section>
      <section className="card">
        <h2>{t(lang, "yourData")}</h2>
        <p className="small muted" style={{ marginTop: 0 }}>
          {lang === "bn" ? "সম্মতি দিয়েছেন: " : "Consent given: "}
          {num(user.consentAt.toISOString().slice(0, 10), lang)}
        </p>
        {user.cameraConsentAt && (
          <p className="small muted">
            {t(lang, "camConsented")}
            {num(user.cameraConsentAt.toISOString().slice(0, 10), lang)}
          </p>
        )}
        <MeActions lang={lang} cameraConsent={!!user.cameraConsentAt} />
      </section>
    </>
  );
}
