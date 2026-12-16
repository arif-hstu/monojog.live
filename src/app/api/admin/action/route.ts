import { NextResponse } from "next/server";
import { prisma } from "@/server/db.ts";
import { sameOrigin } from "@/server/session.ts";
import { isAdmin } from "@/server/admin.ts";

export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await isAdmin())) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const form = await req.formData();
  const action = String(form.get("action") ?? "");
  const userId = String(form.get("userId") ?? "");
  const now = new Date();
  if (action === "ban" && userId) {
    await prisma.user.update({ where: { id: userId }, data: { bannedAt: now, banReason: "admin" } });
    await prisma.report.updateMany({ where: { reportedId: userId, resolvedAt: null }, data: { resolvedAt: now, resolution: "banned" } });
    (globalThis as unknown as { __monojogHub?: { kick: (id: string) => void } }).__monojogHub?.kick(userId);
  } else if (action === "unban" && userId) {
    await prisma.user.update({ where: { id: userId }, data: { bannedAt: null, banReason: null } });
    await prisma.report.updateMany({ where: { reportedId: userId, resolvedAt: null }, data: { resolvedAt: now, resolution: "unbanned" } });
  } else if (action === "dismiss" && userId) {
    await prisma.report.updateMany({ where: { reportedId: userId, resolvedAt: null }, data: { resolvedAt: now, resolution: "dismissed" } });
  } else if (action === "logout") {
    const res = new NextResponse(null, { status: 303, headers: { location: "/admin" } });
    res.cookies.delete("mj_admin");
    return res;
  }
  return new NextResponse(null, { status: 303, headers: { location: "/admin" } });
}
