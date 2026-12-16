import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { currentUser } from "@/server/session.ts";

// Right of access: everything we hold about this user, as JSON.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const data = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, nameBn: true, nameEn: true, avatar: true, color: true, consentAt: true, consentVersion: true,
      createdAt: true, lastSeenAt: true, bannedAt: true, banReason: true,
      goals: { select: { day: true, text: true, doneAt: true, createdAt: true } },
      checkins: { select: { day: true, createdAt: true } },
      sessions: { select: { room: true, day: true, startedAt: true, endedAt: true, seconds: true } },
      pushSubs: { select: { endpoint: true, lang: true, createdAt: true } },
      reportsFiled: { select: { reportedId: true, room: true, reason: true, createdAt: true } },
    },
  });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="monojog-my-data.json"' },
  });
}
