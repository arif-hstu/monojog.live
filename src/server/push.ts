// Web Push for the "Still there?" check, so it reaches people reading a PDF in another app.
// VAPID keys are generated once and kept in the Setting table: no manual setup needed.
import { generateVAPIDKeys, sendNotification, setVapidDetails } from "web-push";
import { prisma } from "./db.ts";

let publicKey: string | null = null;
let ready: Promise<void> | null = null;

export function initPush(): Promise<void> {
  ready ??= (async () => {
    let row = await prisma.setting.findUnique({ where: { key: "vapid" } });
    if (!row) {
      const keys = generateVAPIDKeys();
      row = await prisma.setting.upsert({ where: { key: "vapid" }, create: { key: "vapid", value: JSON.stringify(keys) }, update: {} });
    }
    const keys = JSON.parse(row.value) as { publicKey: string; privateKey: string };
    // Push services want a contact: the site's own address (or CONTACT_EMAIL) is enough.
    const site = process.env.SITE_ADDRESS?.replace(/^https?:\/\//, "");
    const subject = process.env.CONTACT_EMAIL ? `mailto:${process.env.CONTACT_EMAIL}` : site ? `https://${site}` : "https://localhost";
    setVapidDetails(subject, keys.publicKey, keys.privateKey);
    publicKey = keys.publicKey;
  })().catch((e) => {
    ready = null;
    console.error("[push] init", e);
  });
  return ready;
}

export async function vapidPublicKey(): Promise<string | null> {
  if (!publicKey) {
    const row = await prisma.setting.findUnique({ where: { key: "vapid" } });
    if (row) publicKey = (JSON.parse(row.value) as { publicKey: string }).publicKey;
  }
  return publicKey;
}

/** Sends the presence check to every device the user registered. Best effort. */
export async function pushCheck(userId: string, room: string) {
  await initPush();
  if (!publicKey) return;
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  if (!subs.length) return;
  const payload = (lang: string) =>
    JSON.stringify({
      kind: "check",
      room,
      title: lang === "en" ? "Still there? 👋" : "আপনি আছেন তো? 👋",
      body: lang === "en" ? "Tap “I'm here” within 10 minutes to keep your place." : "জায়গা ধরে রাখতে ১০ মিনিটের মধ্যে ‘আছি’ চাপুন।",
      here: lang === "en" ? "I'm here ✋" : "আছি ✋",
    });
  await Promise.all(
    subs.map((s) =>
      sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload(s.lang), { TTL: 600, urgency: "high", topic: "mj-check" }).catch(
        async (e: { statusCode?: number }) => {
          // Gone/expired subscriptions are removed.
          if (e?.statusCode === 404 || e?.statusCode === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        },
      ),
    ),
  );
}
