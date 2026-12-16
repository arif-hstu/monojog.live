import { currentLang, currentUser } from "@/server/session.ts";
import { loadDashboard } from "@/server/userData.ts";
import Welcome from "@/components/Welcome.tsx";
import Lobby from "@/components/Lobby.tsx";
import Streak from "@/components/Streak.tsx";
import Goals from "@/components/Goals.tsx";
import Banned from "@/components/Banned.tsx";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [lang, user] = await Promise.all([currentLang(), currentUser()]);
  if (!user) return <Welcome lang={lang} />;
  if (user.bannedAt) return <Banned lang={lang} />;
  const d = await loadDashboard(user.id);
  return (
    <>
      <Lobby lang={lang} />
      <Streak
        lang={lang}
        me={{ name: lang === "bn" ? user.nameBn : user.nameEn, avatar: user.avatar, color: user.color }}
        initial={d.streak}
        last14={d.last14}
        today={d.today}
      />
      <Goals lang={lang} initial={d.goals} />
    </>
  );
}
