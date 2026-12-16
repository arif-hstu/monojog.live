import { notFound, redirect } from "next/navigation";
import { currentLang, currentUser } from "@/server/session.ts";
import { loadDashboard } from "@/server/userData.ts";
import { getRoom } from "@/lib/rooms.ts";
import RoomClient from "@/components/RoomClient.tsx";
import Goals from "@/components/Goals.tsx";
import Banned from "@/components/Banned.tsx";

export const dynamic = "force-dynamic";

export default async function RoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const room = getRoom(slug);
  if (!room) notFound();
  const [lang, user] = await Promise.all([currentLang(), currentUser()]);
  if (!user) redirect("/");
  if (user.bannedAt) return <Banned lang={lang} />;
  const d = await loadDashboard(user.id);
  return (
    <>
      <RoomClient lang={lang} room={room} meId={user.id} cameraConsent={!!user.cameraConsentAt} />
      <Goals lang={lang} initial={d.goals} />
    </>
  );
}
